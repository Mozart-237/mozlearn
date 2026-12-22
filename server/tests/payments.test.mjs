import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { signWebhook } from '../src/routes/payments.mjs';

const SECRET = 'whsec_test';
async function setup(s) {
  const admin = await s.login('admin@example.test');
  const plan = await s.api('POST', '/v1/admin/plans', { id: 'plan_exam', kind: 'exam_pack', code: 'EXAM', title: 'Pack concours (exemple de test)', priceAmount: 1500, priceCurrency: 'MZN', country: 'MZ', durationDays: 90 }, admin.token);
  assert.equal(plan.status, 200);
  const user = await s.adult();
  return { admin, user };
}
const pay = (s, user, n = 1, extra = {}) => s.api('POST', '/v1/payments', { idemKey: `idem-${n}`, paymentId: `pay-${n}`, planId: 'plan_exam', method: 'mobile_money', operator: 'op', phone: '+258841234567', payerKind: 'self', ...extra }, user.token);
const hook = (s, event, { secret = SECRET, t = Math.floor(s.clock.t / 1000), raw } = {}) => {
  const body = raw ?? JSON.stringify(event);
  return s.api('POST', '/v1/webhooks/payments', body, undefined, { 'X-MozLearn-Signature': signWebhook(secret, body, t) });
};
const confirmed = (ref, id = 'ev1', amount = 1500, currency = 'MZN') => ({ eventId: id, type: 'payment.confirmed', externalRef: ref, amount, currency });
const entitlements = (s, uid) => s.app.db.prepare('SELECT COUNT(*) n FROM entitlements WHERE user_id=?').get(uid).n;

test('catalogue de plans : configurable, sans prix inventé, durée obligatoire', async () => {
  const s = await start();
  try {
    assert.deepEqual((await s.api('GET', '/v1/plans?country=MZ')).body, { simulated: false, plans: [] });
    const { admin } = await setup(s);
    const learner = await s.user();
    assert.equal((await s.api('POST', '/v1/admin/plans', { id: 'x', kind: 'monthly', code: 'M', title: 'M', priceAmount: 1, priceCurrency: 'MZN' }, learner.token)).status, 403);
    assert.equal((await s.api('POST', '/v1/admin/plans', { id: 'x', kind: 'monthly', code: 'M', title: 'M', priceAmount: 1, priceCurrency: 'MZN' }, admin.token)).status, 400, 'durée requise');
    assert.equal((await s.api('POST', '/v1/admin/plans', { id: 'np', kind: 'annual', code: 'A', title: 'Sans prix' }, admin.token)).status, 200);
    const plans = (await s.api('GET', '/v1/plans?country=MZ')).body.plans;
    assert.equal(plans.find((p) => p.id === 'np').priceAmount, null);
    assert.equal((await s.api('GET', '/v1/plans?country=ZA')).body.plans.length, 1, 'plan MZ absent hors MZ');
    const u = await s.adult();
    assert.equal((await s.api('POST', '/v1/payments', { idemKey: 'i', paymentId: 'p', planId: 'np', method: 'card' }, u.token)).status, 409, 'plan sans prix non payable');
  } finally { await s.close(); }
});

test('initiation idempotente ; AUCUN octroi sans confirmation vérifiée', async () => {
  const s = await start();
  try {
    const { user } = await setup(s);
    const r1 = await pay(s, user);
    assert.equal(r1.body.state, 'pending');
    assert.equal(r1.body.simulated, true);
    const r2 = await pay(s, user);
    assert.equal(r2.body.externalRef, r1.body.externalRef, 'même idemKey = même paiement');
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM payments').get().n, 1);
    assert.equal(s.app.db.prepare('SELECT phone_last2 FROM payments').get().phone_last2, '67', 'jamais le numéro complet');
    assert.equal(entitlements(s, user.id), 0);
    // le client ne peut pas se « confirmer » lui-même : aucune route ne le permet
    const get = await s.api('GET', `/v1/payments/pay-1`, undefined, user.token);
    assert.equal(get.body.state, 'pending');
    assert.equal(get.body.receipt, null);
    assert.equal((await s.api('POST', '/v1/payments/pay-1/confirm', {}, user.token)).status, 404);
    assert.equal((await s.api('GET', '/v1/entitlements', undefined, user.token)).body.active, false);
    // les autres ne voient pas ce paiement
    const other = await s.adult();
    assert.equal((await s.api('GET', '/v1/payments/pay-1', undefined, other.token)).status, 404);
    assert.equal((await pay(s, user, 2, { phone: '123' })).status, 400);
  } finally { await s.close(); }
});

test('webhook : signature invalide, absente, expirée ou altérée = rejeté, sans octroi', async () => {
  const s = await start();
  try {
    const { user } = await setup(s);
    const ref = (await pay(s, user)).body.externalRef;
    const ev = confirmed(ref);
    assert.equal((await hook(s, ev, { secret: 'mauvais-secret' })).status, 401);
    assert.equal((await s.api('POST', '/v1/webhooks/payments', JSON.stringify(ev))).status, 401);
    assert.equal((await hook(s, ev, { t: Math.floor(s.clock.t / 1000) - 3600 })).status, 401, 'rejeu hors fenêtre');
    // corps modifié après signature
    const raw = JSON.stringify(ev);
    const sig = signWebhook(SECRET, raw, Math.floor(s.clock.t / 1000));
    const tampered = raw.replace('1500', '1');
    assert.equal((await s.api('POST', '/v1/webhooks/payments', tampered, undefined, { 'X-MozLearn-Signature': sig })).status, 401);
    assert.equal(entitlements(s, user.id), 0);
    assert.equal(s.app.db.prepare("SELECT state FROM payments").get().state, 'pending');
    assert.ok(s.app.db.prepare("SELECT COUNT(*) n FROM abuse_events WHERE kind='webhook_bad_signature'").get().n >= 3);
    const noSecret = await start({ config: { paymentWebhookSecret: '' } });
    try { assert.equal((await hook(noSecret, ev)).status, 503); } finally { await noSecret.close(); }
  } finally { await s.close(); }
});

test('webhook valide : octroi, reçu signé, idempotence, double octroi impossible', async () => {
  const s = await start({ config: { refreshTtlSec: 1e9 } });
  try {
    const { user } = await setup(s);
    const ref = (await pay(s, user)).body.externalRef;
    const r = await hook(s, confirmed(ref));
    assert.equal(r.status, 200);
    assert.equal(r.body.outcome, 'confirmed');
    assert.equal(entitlements(s, user.id), 1);
    // même événement rejoué, ou nouvel événement pour le même paiement : toujours UN seul droit
    assert.equal((await hook(s, confirmed(ref))).body.outcome, 'duplicate');
    assert.equal((await hook(s, confirmed(ref, 'ev-autre'))).body.outcome, 'already_confirmed');
    const burst = await Promise.all(Array.from({ length: 8 }, (_, i) => hook(s, confirmed(ref, `par-${i}`))));
    assert.ok(burst.every((x) => x.status === 200));
    assert.equal(entitlements(s, user.id), 1);
    const ent = await s.api('GET', '/v1/entitlements', undefined, user.token);
    assert.equal(ent.body.active, true);
    assert.equal(ent.body.entitlements[0].validUntil, s.app.db.prepare('SELECT confirmed_at c FROM payments').get().c + 90 * 86400000);
    const rec = (await s.api('GET', '/v1/payments/pay-1', undefined, user.token)).body;
    assert.equal(rec.state, 'confirmed');
    assert.equal(rec.receipt.alg, 'HS256');
    assert.ok(rec.receipt.signature.length >= 32);
    assert.equal(rec.receipt.userId, user.id);
    // le droit part aussi dans le flux de synchro (entité serveur)
    const pulled = (await s.api('GET', '/v1/sync/pull', undefined, user.token)).body.changes.filter((c) => c.entity === 'entitlements');
    assert.equal(pulled.length, 1);
    // le droit expire
    s.clock.t += 91 * 86400000;
    assert.equal((await s.api('GET', '/v1/entitlements', undefined, await s.refresh(user))).body.active, false);
  } finally { await s.close(); }
});

test('montant ou devise incohérents : aucun octroi ; événement pour paiement inconnu ignoré', async () => {
  const s = await start();
  try {
    const { user } = await setup(s);
    const ref = (await pay(s, user)).body.externalRef;
    assert.equal((await hook(s, confirmed(ref, 'm1', 100))).body.outcome, 'amount_mismatch');
    assert.equal((await hook(s, confirmed(ref, 'm2', 1500, 'USD'))).body.outcome, 'amount_mismatch');
    assert.equal(entitlements(s, user.id), 0);
    assert.equal((await hook(s, confirmed('sbx_inconnu', 'm3'))).body.outcome, 'unknown_payment');
    assert.ok(s.app.db.prepare("SELECT COUNT(*) n FROM abuse_events WHERE kind='payment_mismatch'").get().n >= 2);
    assert.equal((await hook(s, { eventId: 'z', type: 'payment.bizarre', externalRef: ref })).status, 400);
  } finally { await s.close(); }
});

test('annulation puis confirmation tardive : pas d\'octroi, signalé pour remboursement', async () => {
  const s = await start();
  try {
    const { user } = await setup(s);
    const ref = (await pay(s, user)).body.externalRef;
    assert.equal((await s.api('POST', '/v1/payments/pay-1/cancel', { ref }, user.token)).body.cancelled, true);
    assert.equal((await hook(s, confirmed(ref))).body.outcome, 'ignored_state_cancelled');
    assert.equal(entitlements(s, user.id), 0);
    assert.equal(s.app.db.prepare("SELECT COUNT(*) n FROM abuse_events WHERE kind='payment_after_cancel'").get().n, 1);
  } finally { await s.close(); }
});

test('réconciliation : webhook perdu rattrapé via le fournisseur, de façon idempotente', async () => {
  const s = await start();
  try {
    const { admin, user } = await setup(s);
    const ref = (await pay(s, user)).body.externalRef;
    const learner = await s.user();
    assert.equal((await s.api('POST', '/v1/admin/payments/reconcile', {}, learner.token)).status, 403);
    const none = await s.api('POST', '/v1/admin/payments/reconcile', { olderThanMin: 0 }, admin.token);
    assert.equal(none.body.confirmed, 0, 'le fournisseur dit encore « pending »');
    assert.equal(entitlements(s, user.id), 0);
    s.app.providers.payment.statuses.set(ref, { state: 'confirmed', amount: 1500, currency: 'MZN' });
    assert.equal((await s.api('POST', '/v1/admin/payments/reconcile', { olderThanMin: 0 }, admin.token)).body.confirmed, 1);
    assert.equal((await s.api('POST', '/v1/admin/payments/reconcile', { olderThanMin: 0 }, admin.token)).body.checked, 0);
    assert.equal(entitlements(s, user.id), 1);
    // un fournisseur qui annonce un mauvais montant n'octroie rien
    const ref2 = (await pay(s, user, 2)).body.externalRef;
    s.app.providers.payment.statuses.set(ref2, { state: 'confirmed', amount: 5, currency: 'MZN' });
    await s.api('POST', '/v1/admin/payments/reconcile', { olderThanMin: 0 }, admin.token);
    assert.equal(entitlements(s, user.id), 1);
    // expiration après 24 h sans nouvelle
    const ref3 = (await pay(s, user, 3)).body.externalRef;
    s.clock.t += 25 * 3600000;
    const out = await s.api('POST', '/v1/admin/payments/reconcile', { olderThanMin: 0 }, await s.refresh(admin));
    assert.ok(out.body.expired >= 1);
    assert.equal(s.app.db.prepare('SELECT state FROM payments WHERE external_ref=?').get(ref3).state, 'expired');
  } finally { await s.close(); }
});

test('remboursement : demande utilisateur, exécution admin, droit révoqué', async () => {
  const s = await start();
  try {
    const { admin, user } = await setup(s);
    const ref = (await pay(s, user)).body.externalRef;
    assert.equal((await s.api('POST', '/v1/payments/pay-1/refund', { reason: 'x' }, user.token)).status, 409, 'rien à rembourser avant confirmation');
    await hook(s, confirmed(ref));
    assert.equal((await s.api('POST', '/v1/payments/pay-1/refund', { reason: 'Doublon' }, user.token)).body.accepted, true);
    const support = await s.user(['support']);
    assert.equal((await s.api('GET', '/v1/admin/payments', undefined, support.token)).body.refundRequests.length, 1);
    assert.equal((await s.api('POST', '/v1/admin/payments/pay-1/refund', {}, support.token)).status, 403, 'seul l\'admin exécute');
    assert.equal((await s.api('POST', '/v1/admin/payments/pay-1/refund', {}, admin.token)).body.outcome, 'refunded');
    assert.equal((await s.api('GET', '/v1/entitlements', undefined, user.token)).body.active, false);
    assert.equal((await s.api('GET', '/v1/payments/pay-1', undefined, user.token)).body.state, 'refunded');
    // une confirmation rejouée ne ressuscite pas le droit
    assert.equal((await hook(s, confirmed(ref, 'late'))).body.outcome, 'ignored_state_refunded');
    assert.equal((await s.api('GET', '/v1/entitlements', undefined, user.token)).body.active, false);
  } finally { await s.close(); }
});

test('mineur : paiement refusé sans accord parental vérifié', async () => {
  const s = await start();
  try {
    await setup(s);
    const kid = await s.user();
    assert.equal((await pay(s, kid)).body.error, 'age_required');
    await s.api('PUT', '/v1/me', { birthYear: new Date(s.clock.t).getUTCFullYear() - 13 }, kid.token);
    assert.equal((await pay(s, kid)).body.error, 'guardian_consent_required');
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM payments').get().n, 0);
  } finally { await s.close(); }
});
