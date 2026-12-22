// Tests du lot i : machine à états, idempotence, reçus, réconciliation, droits, mineurs, fraude, file hors-ligne, promos, couverture, i18n.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import { saveBirthYear } from '../features/identity/repository.ts';
import { getPlan, getEntitlementInfo, expireEntitlements } from '../features/entitlements/api.ts';
import * as L from '../features/payments/logic.ts';
import * as R from '../features/payments/repository.ts';
import { MockPaymentTransport, MockBillingTransport, MockPlanCatalogTransport } from '../features/payments/transport.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const NOW = Date.parse('2026-03-15T10:00:00Z'); const DAY = 86400000;
const db = await createTestDb();
for (const [id, y] of [['adult', 1995], ['kid', 2012]]) {
  await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES (?, ?, 'fr', 0, 0)", [id, id]);
  await saveBirthYear(db, id, y);
}
const plan = { id: 'p1', code: 'premium', kind: 'monthly', title: 'Plan de test', priceAmount: 1, priceCurrency: 'TST', country: null, examDate: null, example: false, source: 'server' };
await R.savePlans(db, [plan], NOW);
// Transport « serveur » scripté (le test n'invente aucun prix : montant 1 TST fictif, plan de test)
const server = (state, receiptOf) => ({
  simulated: false, calls: 0,
  async initiate(i) { this.calls += 1; return { simulated: false, externalRef: `ref_${i.paymentId}`, state: 'pending' }; },
  async status(ref, id) { return { simulated: false, state, receipt: receiptOf ? receiptOf(id) : null }; },
  async cancel() { return { simulated: false, cancelled: true }; },
});
const sig = 'A'.repeat(40);
const rc = (id, over = {}) => ({ paymentId: id, userId: 'adult', planId: 'p1', validUntil: NOW + 30 * DAY, issuedAt: NOW, number: 'N-1', alg: 'ES256', signature: sig, ...over });
const start = (o) => R.startPayment(db, { userId: 'adult', plan, method: 'mobile_money', operator: 'orange', phone: '0612345678', online: true, now: NOW, ...o });

await step('machine à états : transitions valides et refusées', () => {
  assert.ok(L.canTransition('created', 'pending')); assert.ok(L.canTransition('pending', 'confirmed')); assert.ok(L.canTransition('confirmed', 'refunded'));
  assert.ok(L.canTransition('confirmed', 'disputed')); assert.ok(L.canTransition('disputed', 'confirmed'));
  assert.ok(!L.canTransition('failed', 'confirmed')); assert.ok(!L.canTransition('confirmed', 'pending')); assert.ok(!L.canTransition('refunded', 'confirmed')); assert.ok(!L.canTransition('created', 'confirmed'));
});
await step('plans : exemples sans prix, non payables, « Non communiqué »', async () => {
  assert.ok(L.EXAMPLE_PLANS.every((p) => p.priceAmount === null && p.example && p.title.includes('Exemple')));
  assert.ok(!L.isPayable(L.EXAMPLE_PLANS[1])); assert.equal(L.priceText(null, null, 'NC'), 'NC'); assert.equal(L.priceText(5, null, 'NC'), 'NC'); assert.ok(L.isPayable(plan));
  const cfg = JSON.parse(readFileSync('data/config/plans.example.json', 'utf8'));
  const parsed = L.parsePlans(cfg, 'config'); assert.equal(parsed.length, 3); assert.ok(parsed.every((p) => p.priceAmount === null && p.example));
  assert.equal(L.parsePlans([{ id: 'x', kind: 'monthly', title: 't', priceAmount: 5, priceCurrency: 'xof1234567' }], 'server')[0].priceAmount, null);
  const seeded = await db.getAllAsync("SELECT * FROM i_plans WHERE example = 1"); assert.ok(seeded.length >= 5); assert.ok(seeded.every((p) => p.price_amount === null));
  const sync = await R.syncCatalog(db, new MockPlanCatalogTransport(), null); assert.equal(sync.simulated, true);
});
await step('sans prix ou exemple : paiement refusé', async () => {
  const r = await R.startPayment(db, { userId: 'adult', plan: L.EXAMPLE_PLANS[1], method: 'card', transport: server('pending'), online: true, now: NOW });
  assert.deepEqual(r, { ok: false, reason: 'no_price' });
});
await step('mineur : pas d’achat sans accord parental vérifié', async () => {
  const r = await start({ userId: 'kid', transport: server('pending') }); assert.deepEqual(r, { ok: false, reason: 'minor_consent' });
  await db.runAsync("INSERT INTO a1_guardian_consents (user_id, contact, contact_kind, status, simulated, requested_at) VALUES ('kid','p@x.org','email','verified',0,0)");
  const ok = await start({ userId: 'kid', transport: server('pending'), now: NOW + 1000 }); assert.ok(ok.ok);
});
await step('validation du numéro et opérateur ; numéro masqué', async () => {
  assert.equal((await start({ phone: '12', transport: server('pending') })).reason, 'bad_phone');
  assert.equal((await start({ operator: null, transport: server('pending') })).reason, 'bad_operator');
  assert.equal(L.maskPhone('+221 77 123 45 67'), '••••67');
});
let first;
await step('idempotence : même clé et paiement ouvert = aucun second paiement', async () => {
  const tr = server('pending');
  const a = await start({ transport: tr, idemKey: 'K1' }); assert.ok(a.ok && !a.duplicate); first = a.payment; assert.equal(first.state, 'pending'); assert.equal(first.phoneHint, '••••78');
  const b = await start({ transport: tr, idemKey: 'K1' }); assert.ok(b.duplicate); assert.equal(b.payment.id, first.id);
  const c = await start({ transport: tr, idemKey: 'K2' }); assert.ok(c.duplicate); assert.equal(c.payment.id, first.id);
  assert.equal(tr.calls, 1);
  const cnt = await db.getFirstAsync("SELECT COUNT(*) AS n FROM i_payments WHERE user_id = 'adult'"); assert.equal(cnt.n, 1);
});
await step('aucun droit sans confirmation signée ; reçu invalide refusé', async () => {
  assert.equal(await getPlan(db, 'adult', NOW), 'free');
  const noReceipt = server('confirmed', () => null);
  let r = await R.refreshPayment(db, first.id, noReceipt, NOW); assert.equal(r.changed, false); assert.equal(r.grant.reason, 'shape');
  r = await R.refreshPayment(db, first.id, server('confirmed', (id) => rc(id, { signature: 'court' })), NOW); assert.equal(r.grant.reason, 'signature');
  r = await R.refreshPayment(db, first.id, server('confirmed', (id) => rc(id, { userId: 'autre' })), NOW); assert.equal(r.grant.reason, 'mismatch');
  r = await R.refreshPayment(db, first.id, server('confirmed', (id) => rc(id, { validUntil: NOW - 1 })), NOW); assert.equal(r.grant.reason, 'already_expired');
  r = await R.refreshPayment(db, first.id, server('confirmed', (id) => rc(id, { issuedAt: NOW + DAY })), NOW); assert.equal(r.grant.reason, 'future');
  assert.equal(await getPlan(db, 'adult', NOW), 'free'); assert.equal((await R.getPayment(db, first.id)).state, 'pending');
});
await step('confirmation signée : droit accordé une seule fois (pas de double octroi)', async () => {
  const ok = server('confirmed', (id) => rc(id));
  const r = await R.refreshPayment(db, first.id, ok, NOW); assert.ok(r.changed && r.grant.granted);
  assert.equal(await getPlan(db, 'adult', NOW), 'premium');
  const again = await R.refreshPayment(db, first.id, ok, NOW + 1000); assert.equal(again.changed, false);
  await R.reconcileAll(db, 'adult', ok, NOW + 2000);
  const e = await db.getAllAsync("SELECT * FROM entitlements WHERE user_id = 'adult'"); assert.equal(e.length, 1); assert.equal(e[0].source, 'payment');
  const info = await getEntitlementInfo(db, 'adult', NOW); assert.equal(info.validUntil, NOW + 30 * DAY); assert.equal(info.demo, false);
  assert.equal((await R.listReceipts(db, 'adult')).length, 1);
  const ev = await R.listEvents(db, first.id); assert.deepEqual(ev.map((x) => x.to_state), ['created', 'pending', 'confirmed']);
});
await step('expiration et rappels', async () => {
  assert.equal(L.expiryReminder(NOW + 30 * DAY, NOW).level, 'none'); assert.equal(L.expiryReminder(NOW + 5 * DAY, NOW).level, 'soon'); assert.equal(L.expiryReminder(NOW + 3600_000, NOW).level, 'today');
  assert.equal(L.expiryReminder(NOW - 1, NOW).level, 'expired'); assert.equal(L.expiryReminder(null, NOW).level, 'none');
  assert.equal(await getPlan(db, 'adult', NOW + 31 * DAY), 'free');
  assert.equal(await expireEntitlements(db, 'adult', NOW + 31 * DAY), 1);
  assert.equal((await db.getFirstAsync("SELECT status FROM entitlements WHERE id = ?", [`ent_${first.id}`])).status, 'expired');
});
await step('réconciliation : décisions locales vs serveur', () => {
  assert.deepEqual(L.reconcileDecision('pending', 'confirmed'), { kind: 'transition', to: 'confirmed' });
  assert.deepEqual(L.reconcileDecision('confirmed', 'pending'), { kind: 'keep' }); // jamais de rétrogradation
  assert.deepEqual(L.reconcileDecision('pending', 'unknown'), { kind: 'keep', flag: 'missing_remote' });
  assert.deepEqual(L.reconcileDecision('confirmed', 'refunded'), { kind: 'transition', to: 'refunded' });
  assert.deepEqual(L.reconcileDecision('failed', 'confirmed'), { kind: 'keep' });
});
await step('remboursement : demande, puis état serveur => droit annulé', async () => {
  const r = await R.requestRefund(db, first.id, 'motif', new MockBillingTransport(), NOW); assert.deepEqual(r, { ok: true, sent: false });
  const dup = await R.requestRefund(db, first.id, 'x', new MockBillingTransport(), NOW); assert.deepEqual(dup, { ok: true, sent: false });
  assert.equal((await R.listRefunds(db, 'adult')).length, 1);
  await db.runAsync("UPDATE entitlements SET status='active' WHERE id = ?", [`ent_${first.id}`]);
  await R.refreshPayment(db, first.id, server('refunded'), NOW);
  assert.equal((await R.getPayment(db, first.id)).state, 'refunded');
  assert.equal((await db.getFirstAsync("SELECT status FROM entitlements WHERE id = ?", [`ent_${first.id}`])).status, 'cancelled');
  assert.equal((await R.requestRefund(db, first.id, '', new MockBillingTransport(), NOW)).ok, false);
});
await step('simulation : aucun droit hors mode démo ; démo explicite = 24 h étiquetées', async () => {
  const mock = new MockPaymentTransport();
  const a = await start({ userId: 'adult', transport: mock, now: NOW + 40 * DAY, idemKey: 'S1' });
  assert.ok(a.ok); assert.equal(a.payment.simulated, true);
  await R.refreshPayment(db, a.payment.id, mock, NOW + 40 * DAY);
  assert.equal(await getPlan(db, 'adult', NOW + 40 * DAY), 'free'); const f = await R.getPayment(db, a.payment.id); assert.equal(f.state, 'failed'); assert.equal(f.lastError, 'simulation_only');
  await R.setDemoMode(db, true);
  const b = await start({ transport: mock, now: NOW + 41 * DAY, idemKey: 'S2' });
  await R.refreshPayment(db, b.payment.id, mock, NOW + 41 * DAY);
  const info = await getEntitlementInfo(db, 'adult', NOW + 41 * DAY); assert.equal(info.plan, 'premium'); assert.equal(info.demo, true); assert.equal(info.validUntil, NOW + 42 * DAY);
  assert.equal((await R.listReceipts(db, 'adult')).length, 1); // aucun reçu fabriqué par la démo
  await R.setDemoMode(db, false);
});
await step('hors-ligne : file d’attente puis envoi avec la même clé', async () => {
  await db.runAsync("UPDATE i_payments SET state='cancelled' WHERE state IN ('created','pending')");
  const tr = server('pending');
  const q = await start({ transport: tr, online: false, idemKey: 'Q1', now: NOW + 50 * DAY }); assert.ok(q.queued); assert.equal(q.payment.state, 'created'); assert.equal(await R.queueSize(db, 'adult'), 1);
  assert.equal(tr.calls, 0);
  assert.equal(await R.flushQueue(db, 'adult', tr, NOW + 50 * DAY), 1); assert.equal(tr.calls, 1);
  assert.equal((await R.getPayment(db, q.payment.id)).state, 'pending'); assert.equal(await R.queueSize(db, 'adult'), 0);
  const failing = { ...tr, async initiate() { const { ApiError } = await import('../integrations/http.ts'); throw new ApiError('network'); } };
  await R.cancelPayment(db, q.payment.id, tr, NOW + 50 * DAY);
  const q2 = await start({ transport: failing, idemKey: 'Q2', now: NOW + 51 * DAY }); assert.ok(q2.queued);
});
await step('annulation', async () => {
  await db.runAsync("UPDATE i_payments SET state='cancelled' WHERE state IN ('created','pending')"); await db.runAsync('DELETE FROM i_queue');
  const a = await start({ transport: server('pending'), idemKey: 'C1', now: NOW + 60 * DAY });
  assert.ok(await R.cancelPayment(db, a.payment.id, server('pending'), NOW + 60 * DAY)); assert.equal((await R.getPayment(db, a.payment.id)).state, 'cancelled');
  assert.equal(await R.cancelPayment(db, a.payment.id, server('pending')), false);
});
await step('fraude locale : échecs répétés verrouillent temporairement', async () => {
  const f = [{ kind: 'failure', at: NOW }, { kind: 'failure', at: NOW + 1 }, { kind: 'failure', at: NOW + 2 }];
  assert.equal(L.assessFraud(f, NOW + 3).locked, true); assert.equal(L.assessFraud(f, NOW + 16 * 60_000).locked, false); assert.equal(L.assessFraud(f.slice(0, 2), NOW + 3).locked, false);
  await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('fr1','fr1','fr',0,0)"); await saveBirthYear(db, 'fr1', 1990);
  for (let i = 0; i < 3; i++) await R.recordFraud(db, 'fr1', 'failure', NOW + i);
  const r = await R.startPayment(db, { userId: 'fr1', plan, method: 'card', transport: server('pending'), online: true, now: NOW + 100 }); assert.equal(r.reason, 'locked');
});
await step('promo : validée par le serveur uniquement (simulation = refus)', async () => {
  assert.equal((await R.applyPromo(db, 'adult', 'a!', new MockBillingTransport(), true)).reason, 'format');
  assert.equal((await R.applyPromo(db, 'adult', 'ABCD-12', new MockBillingTransport(), true)).reason, 'simulation');
  assert.equal((await R.applyPromo(db, 'adult', 'ABCD-12', new MockBillingTransport(), false)).reason, 'offline');
  const srv = { simulated: false, async validatePromo() { return { simulated: false, valid: true, label: 'Libellé serveur', trial: true }; }, async requestRefund() { return { simulated: false, accepted: true }; } };
  const ok = await R.applyPromo(db, 'adult', 'abcd-12', srv, true, NOW); assert.ok(ok.ok && ok.trial);
  assert.equal((await R.listPromos(db, 'adult')).length, 1); assert.equal(L.normalizePromo('ab cd!12'), 'ABCD12');
  assert.equal((await R.referralState(db, 'adult')).redeemedStatus, null);
});
await step('droit d’effacement RGPD : tables utilisateur déclarées', async () => {
  const { module_i } = await import('../db/modules/wp_i.ts');
  assert.ok(module_i.userTables.length >= 7); for (const t of module_i.userTables) await db.getAllAsync(`SELECT * FROM ${t.table} WHERE ${t.where.replace('?', "'adult'")}`);
});
await step('couverture et i18n', () => {
  const rules = JSON.parse(readFileSync('docs/coverage/i.json', 'utf8')).rules; assert.ok(rules.length >= 18);
  const arbo = readFileSync('docs/arborescence.md', 'utf8'); for (const r of rules) assert.ok(arbo.includes(r.match), r.match);
  const k = Object.keys(getMessages('fr').wp_i); assert.ok(k.length > 100);
  for (const l of ['en', 'ar', 'pt']) assert.deepEqual(Object.keys(getMessages(l).wp_i), k);
  assert.ok(/EXEMPLE/.test(readFileSync('data/config/plans.example.json', 'utf8')));
});
console.log(`${n} étapes OK`);
