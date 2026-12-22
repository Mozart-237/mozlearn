import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';
import { ApiError } from '../../integrations/http';
import { expireEntitlements } from '../entitlements/api';
import { guardianStatusOf, loadExtra, loadReferral } from '../identity/repository';
import { isMinor } from '../identity/account';
import {
  EXAMPLE_PLANS, assessFraud, canTransition, checkReceipt, isOpen, isPayable, isPromoShape, isPaymentState, maskPhone, minorMayPurchase,
  newIdemKey, normalizePromo, parsePlans, reconcileDecision, type FraudEvent, type Method, type PaymentState, type PlanRow, type Receipt,
} from './logic';
import type { BillingTransport, PaymentTransport, PlanCatalogTransport } from './transport';

export type Payment = {
  id: string; userId: string; idemKey: string; planId: string; method: Method; operator: string | null; phoneHint: string | null;
  payerKind: 'self' | 'third_party'; state: PaymentState; amount: number | null; currency: string | null; externalRef: string | null;
  simulated: boolean; granted: boolean; lastError: string | null; createdAt: number; updatedAt: number;
};
type PRow = { id: string; user_id: string; idem_key: string; plan_id: string; method: Method; operator: string | null; phone_hint: string | null; payer_kind: 'self' | 'third_party'; state: string; amount: number | null; currency: string | null; external_ref: string | null; simulated: number; granted: number; last_error: string | null; created_at: number; updated_at: number };
const toPayment = (r: PRow): Payment => ({
  id: r.id, userId: r.user_id, idemKey: r.idem_key, planId: r.plan_id, method: r.method, operator: r.operator, phoneHint: r.phone_hint, payerKind: r.payer_kind,
  state: isPaymentState(r.state) ? r.state : 'failed', amount: r.amount, currency: r.currency, externalRef: r.external_ref, simulated: r.simulated === 1,
  granted: r.granted === 1, lastError: r.last_error, createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const u = await getSetting(db, 'current_user_id');
  if (!u) throw new Error('no_user');
  return u;
}

// ---------- Plans ----------
const toPlan = (r: { id: string; code: string; kind: string; title: string; price_amount: number | null; price_currency: string | null; country: string | null; exam_date: number | null; example: number; source: string }): PlanRow => ({
  id: r.id, code: r.code, kind: r.kind as PlanRow['kind'], title: r.title, priceAmount: r.price_amount, priceCurrency: r.price_currency,
  country: r.country, examDate: r.exam_date, example: r.example === 1, source: r.source as PlanRow['source'],
});
export async function savePlans(db: SQLiteDatabase, plans: PlanRow[], now = Date.now()): Promise<void> {
  for (const p of plans) {
    await db.runAsync(
      `INSERT INTO i_plans (id, code, kind, title, price_amount, price_currency, country, exam_date, example, source, fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET code=excluded.code, kind=excluded.kind, title=excluded.title, price_amount=excluded.price_amount,
         price_currency=excluded.price_currency, country=excluded.country, exam_date=excluded.exam_date, example=excluded.example, source=excluded.source, fetched_at=excluded.fetched_at`,
      [p.id, p.code, p.kind, p.title, p.priceAmount, p.priceCurrency, p.country, p.examDate, p.example ? 1 : 0, p.source, now],
    );
  }
}
export async function listPlans(db: SQLiteDatabase): Promise<PlanRow[]> {
  const rows = await db.getAllAsync<Parameters<typeof toPlan>[0]>('SELECT * FROM i_plans ORDER BY example ASC, rowid ASC');
  return rows.map(toPlan);
}
export async function getPlanRow(db: SQLiteDatabase, id: string): Promise<PlanRow | null> {
  const r = await db.getFirstAsync<Parameters<typeof toPlan>[0]>('SELECT * FROM i_plans WHERE id = ?', [id]);
  return r ? toPlan(r) : null;
}
/** Remplace les plans « server » par la réponse du serveur ; les plans d'exemple disparaissent dès qu'un vrai plan existe. */
export async function syncCatalog(db: SQLiteDatabase, transport: PlanCatalogTransport, country: string | null, now = Date.now()): Promise<{ ok: boolean; count: number; simulated: boolean }> {
  try {
    const res = await transport.fetchPlans(country);
    const plans = parsePlans(res.plans, 'server');
    if (!res.simulated && plans.length) {
      await db.runAsync("DELETE FROM i_plans WHERE source = 'server'");
      await savePlans(db, plans, now);
      await db.runAsync("DELETE FROM i_plans WHERE example = 1 AND source = 'example'");
    }
    return { ok: true, count: plans.length, simulated: res.simulated };
  } catch { return { ok: false, count: 0, simulated: false }; }
}
/** Charge une configuration saisie par le propriétaire (format de data/config/plans.example.json). */
export async function loadOwnerConfig(db: SQLiteDatabase, json: unknown, now = Date.now()): Promise<number> {
  const plans = parsePlans(json, 'config');
  await savePlans(db, plans, now);
  return plans.length;
}
export async function ensureExamplePlans(db: SQLiteDatabase): Promise<void> {
  const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM i_plans');
  if (!n || n.n === 0) await savePlans(db, EXAMPLE_PLANS, 0);
}

// ---------- Mode démo (jamais actif par défaut) ----------
export const isDemoMode = async (db: SQLiteDatabase) => (await getSetting(db, 'i_demo_mode')) === '1';
export const setDemoMode = (db: SQLiteDatabase, on: boolean) => setSetting(db, 'i_demo_mode', on ? '1' : '0');

// ---------- Fraude ----------
export async function recordFraud(db: SQLiteDatabase, userId: string, kind: FraudEvent['kind'], now = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO i_fraud (user_id, kind, at) VALUES (?, ?, ?)', [userId, kind, now]);
}
export async function fraudState(db: SQLiteDatabase, userId: string, now = Date.now()) {
  const rows = await db.getAllAsync<{ kind: string; at: number }>('SELECT kind, at FROM i_fraud WHERE user_id = ? ORDER BY at DESC LIMIT 50', [userId]);
  return assessFraud(rows.map((r) => ({ kind: r.kind === 'failure' ? 'failure' : 'initiate', at: r.at })), now);
}

// ---------- Paiements ----------
export async function getPayment(db: SQLiteDatabase, id: string): Promise<Payment | null> {
  const r = await db.getFirstAsync<PRow>('SELECT * FROM i_payments WHERE id = ?', [id]);
  return r ? toPayment(r) : null;
}
export async function listPayments(db: SQLiteDatabase, userId: string, limit = 50): Promise<Payment[]> {
  return (await db.getAllAsync<PRow>('SELECT * FROM i_payments WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit])).map(toPayment);
}
export async function listEvents(db: SQLiteDatabase, paymentId: string) {
  return db.getAllAsync<{ from_state: string | null; to_state: string; source: string; at: number }>('SELECT from_state, to_state, source, at FROM i_payment_events WHERE payment_id = ? ORDER BY id', [paymentId]);
}

/** Change d'état si la machine l'autorise ; journalise. Renvoie false sinon (jamais d'exception pour un état déjà atteint). */
export async function transition(db: SQLiteDatabase, id: string, to: PaymentState, source: string, now = Date.now(), patch: { lastError?: string | null; externalRef?: string | null; simulated?: boolean } = {}): Promise<boolean> {
  const p = await getPayment(db, id);
  if (!p || !canTransition(p.state, to)) return false;
  await db.runAsync(
    'UPDATE i_payments SET state = ?, updated_at = ?, last_error = COALESCE(?, last_error), external_ref = COALESCE(?, external_ref), simulated = ? WHERE id = ?',
    [to, now, patch.lastError ?? null, patch.externalRef ?? null, (patch.simulated ?? p.simulated) ? 1 : 0, id],
  );
  await db.runAsync('INSERT INTO i_payment_events (payment_id, from_state, to_state, source, at) VALUES (?,?,?,?,?)', [id, p.state, to, source, now]);
  if (to === 'failed' || to === 'expired') await recordFraud(db, p.userId, 'failure', now);
  if (to === 'refunded') await db.runAsync("UPDATE entitlements SET status = 'cancelled', updated_at = ? WHERE id = ?", [now, `ent_${id}`]);
  return true;
}

export type StartInput = {
  userId: string; plan: PlanRow; method: Method; operator?: string | null; phone?: string | null; payerKind?: 'self' | 'third_party';
  transport: PaymentTransport; online: boolean; idemKey?: string; now?: number; rand?: () => number; year?: number;
};
export type StartOutcome =
  | { ok: true; payment: Payment; queued: boolean; duplicate: boolean }
  | { ok: false; reason: 'no_price' | 'minor_consent' | 'locked' | 'bad_phone' | 'bad_operator'; until?: number };

export async function startPayment(db: SQLiteDatabase, i: StartInput): Promise<StartOutcome> {
  const now = i.now ?? Date.now();
  if (!isPayable(i.plan)) return { ok: false, reason: 'no_price' };
  const extra = await loadExtra(db, i.userId);
  const minor = isMinor(extra.birthYear, new Date(now).getFullYear());
  if (!minorMayPurchase(minor, await guardianStatusOf(db, i.userId))) return { ok: false, reason: 'minor_consent' };
  const fraud = await fraudState(db, i.userId, now);
  if (fraud.locked) return { ok: false, reason: 'locked', until: fraud.until ?? undefined };
  if (i.method === 'mobile_money' && !i.operator) return { ok: false, reason: 'bad_operator' };
  const hint = i.method === 'mobile_money' ? maskPhone(i.phone ?? '') : null;
  if (i.method === 'mobile_money' && !hint) return { ok: false, reason: 'bad_phone' };

  // Idempotence : même clé, ou paiement déjà ouvert pour le même plan = on renvoie l'existant (jamais deux débits).
  const key = i.idemKey ?? newIdemKey(i.userId, i.plan.id, i.rand, now);
  const same = await db.getFirstAsync<PRow>('SELECT * FROM i_payments WHERE idem_key = ?', [key]);
  if (same) return { ok: true, payment: toPayment(same), queued: false, duplicate: true };
  const open = await db.getFirstAsync<PRow>("SELECT * FROM i_payments WHERE user_id = ? AND plan_id = ? AND state IN ('created','pending') ORDER BY created_at DESC LIMIT 1", [i.userId, i.plan.id]);
  if (open) return { ok: true, payment: toPayment(open), queued: false, duplicate: true };

  const id = `pay_${now.toString(36)}${Math.floor((i.rand ?? Math.random)() * 1e9).toString(36)}`;
  await db.runAsync(
    `INSERT INTO i_payments (id, user_id, idem_key, plan_id, method, operator, phone_hint, payer_kind, state, amount, currency, simulated, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,'created',?,?,?,?,?)`,
    [id, i.userId, key, i.plan.id, i.method, i.operator ?? null, hint, i.payerKind ?? 'self', i.plan.priceAmount, i.plan.priceCurrency, i.transport.simulated ? 1 : 0, now, now],
  );
  await db.runAsync('INSERT INTO i_payment_events (payment_id, from_state, to_state, source, at) VALUES (?,NULL,?,?,?)', [id, 'created', 'app', now]);
  await recordFraud(db, i.userId, 'initiate', now);
  const queue = async () => { await db.runAsync('INSERT OR IGNORE INTO i_queue (id, user_id, payment_id, attempts, created_at) VALUES (?,?,?,0,?)', [`q_${id}`, i.userId, id, now]); };
  const input = { idemKey: key, paymentId: id, planId: i.plan.id, method: i.method, operator: i.operator ?? null, phone: i.method === 'mobile_money' ? (i.phone ?? null) : null, payerKind: i.payerKind ?? 'self' } as const;
  if (!i.online) { await queue(); return { ok: true, payment: (await getPayment(db, id))!, queued: true, duplicate: false }; }
  try {
    const r = await i.transport.initiate(input);
    if (r.state === 'failed') await transition(db, id, 'failed', 'server', now, { lastError: r.error ?? 'failed', simulated: r.simulated });
    else await transition(db, id, 'pending', 'server', now, { externalRef: r.externalRef, simulated: r.simulated });
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'network' || e.code === 'unavailable')) { await queue(); return { ok: true, payment: (await getPayment(db, id))!, queued: true, duplicate: false }; }
    await transition(db, id, 'failed', 'app', now, { lastError: e instanceof ApiError ? e.code : 'unknown' });
  }
  return { ok: true, payment: (await getPayment(db, id))!, queued: false, duplicate: false };
}

/** Paiements en file d'attente (hors-ligne) renvoyés au serveur avec la MÊME clé d'idempotence. */
export async function flushQueue(db: SQLiteDatabase, userId: string, transport: PaymentTransport, now = Date.now()): Promise<number> {
  const rows = await db.getAllAsync<{ id: string; payment_id: string }>('SELECT id, payment_id FROM i_queue WHERE user_id = ? ORDER BY created_at', [userId]);
  let sent = 0;
  for (const q of rows) {
    const p = await getPayment(db, q.payment_id);
    if (!p || p.state !== 'created') { await db.runAsync('DELETE FROM i_queue WHERE id = ?', [q.id]); continue; }
    try {
      const r = await transport.initiate({ idemKey: p.idemKey, paymentId: p.id, planId: p.planId, method: p.method, operator: p.operator, phone: null, payerKind: p.payerKind });
      if (r.state === 'failed') await transition(db, p.id, 'failed', 'server', now, { lastError: r.error ?? 'failed', simulated: r.simulated });
      else await transition(db, p.id, 'pending', 'server', now, { externalRef: r.externalRef, simulated: r.simulated });
      await db.runAsync('DELETE FROM i_queue WHERE id = ?', [q.id]); sent += 1;
    } catch { await db.runAsync('UPDATE i_queue SET attempts = attempts + 1 WHERE id = ?', [q.id]); }
  }
  return sent;
}
export const queueSize = async (db: SQLiteDatabase, userId: string) => (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM i_queue WHERE user_id = ?', [userId]))?.n ?? 0;

// ---------- Droits : accordés UNIQUEMENT sur confirmation serveur signée (ou mode démo explicite) ----------
export type GrantOutcome = { granted: boolean; reason?: 'shape' | 'signature' | 'mismatch' | 'future' | 'already_expired' | 'simulation' | 'already' };
export async function grantFromConfirmation(db: SQLiteDatabase, p: Payment, rawReceipt: unknown, simulated: boolean, now = Date.now()): Promise<GrantOutcome> {
  if (p.granted) return { granted: false, reason: 'already' };
  let validUntil: number | null = null; let source = 'payment';
  if (simulated) {
    if (!(await isDemoMode(db))) return { granted: false, reason: 'simulation' };
    source = 'demo'; validUntil = now + 24 * 3600_000; // démo : 24 h, jamais un vrai abonnement
  } else {
    const c = checkReceipt(rawReceipt, { paymentId: p.id, userId: p.userId, planId: p.planId }, now);
    if (!c.ok) return { granted: false, reason: c.reason };
    await storeReceipt(db, c.receipt, now); validUntil = c.receipt.validUntil;
  }
  await db.runAsync(
    `INSERT INTO entitlements (id, user_id, plan_code, status, valid_until, source, updated_at) VALUES (?,?,'premium','active',?,?,?)
     ON CONFLICT(id) DO NOTHING`, [`ent_${p.id}`, p.userId, validUntil, source, now]);
  await db.runAsync('UPDATE i_payments SET granted = 1, updated_at = ? WHERE id = ? AND granted = 0', [now, p.id]);
  return { granted: true };
}
async function storeReceipt(db: SQLiteDatabase, r: Receipt, now: number): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO i_receipts (payment_id, user_id, number, signature, payload, form_ok, valid_until, issued_at, created_at) VALUES (?,?,?,?,?,1,?,?,?)`,
    [r.paymentId, r.userId, r.number, r.signature, JSON.stringify({ planId: r.planId, alg: r.alg }), r.validUntil, r.issuedAt, now]);
}
export type StoredReceipt = { paymentId: string; number: string | null; validUntil: number | null; issuedAt: number; formOk: boolean };
export async function listReceipts(db: SQLiteDatabase, userId: string): Promise<StoredReceipt[]> {
  const rows = await db.getAllAsync<{ payment_id: string; number: string | null; valid_until: number | null; issued_at: number; form_ok: number }>('SELECT * FROM i_receipts WHERE user_id = ? ORDER BY issued_at DESC', [userId]);
  return rows.map((r) => ({ paymentId: r.payment_id, number: r.number, validUntil: r.valid_until, issuedAt: r.issued_at, formOk: r.form_ok === 1 }));
}

/** Interroge le serveur pour un paiement et applique l'état distant (réconciliation d'un paiement). */
export async function refreshPayment(db: SQLiteDatabase, id: string, transport: PaymentTransport, now = Date.now()): Promise<{ changed: boolean; grant?: GrantOutcome }> {
  const p = await getPayment(db, id);
  if (!p || !p.externalRef) return { changed: false };
  let remote;
  try { remote = await transport.status(p.externalRef, p.id); } catch { return { changed: false }; }
  const d = reconcileDecision(p.state, remote.state);
  if (d.kind === 'keep') {
    // Réparation : confirmé mais droit jamais accordé (app tuée avant) ; l'octroi reste idempotent.
    if (p.state === 'confirmed' && !p.granted && remote.state === 'confirmed') return { changed: false, grant: await grantFromConfirmation(db, p, remote.receipt, remote.simulated, now) };
    return { changed: false };
  }
  if (d.to === 'confirmed') {
    const g = await grantFromConfirmation(db, p, remote.receipt, remote.simulated, now);
    if (!g.granted) {
      // Pas de droit sans reçu valide : la simulation hors démo échoue, un reçu invalide reste en attente (le serveur redonnera le reçu).
      if (g.reason === 'simulation') await transition(db, id, 'failed', 'app', now, { lastError: 'simulation_only', simulated: true });
      return { changed: g.reason === 'simulation', grant: g };
    }
    await transition(db, id, 'confirmed', 'server', now, { simulated: remote.simulated });
    return { changed: true, grant: g };
  }
  return { changed: await transition(db, id, d.to, 'server', now, { simulated: remote.simulated }) };
}

/** Réconciliation complète : états locaux vs serveur, file hors-ligne, expiration. Jamais de double octroi. */
export async function reconcileAll(db: SQLiteDatabase, userId: string, transport: PaymentTransport, now = Date.now()): Promise<{ updated: number; sent: number; expired: number }> {
  const sent = await flushQueue(db, userId, transport, now);
  let updated = 0;
  for (const p of await listPayments(db, userId, 100)) {
    if (p.state === 'created' || p.state === 'pending' || p.state === 'confirmed' || p.state === 'disputed') {
      if ((await refreshPayment(db, p.id, transport, now)).changed) updated += 1;
    }
  }
  return { updated, sent, expired: await expireEntitlements(db, userId, now) };
}
export async function cancelPayment(db: SQLiteDatabase, id: string, transport: PaymentTransport, now = Date.now()): Promise<boolean> {
  const p = await getPayment(db, id);
  if (!p || !isOpen(p.state)) return false;
  if (p.externalRef) { try { await transport.cancel(p.externalRef, p.id); } catch { /* le serveur tranchera à la réconciliation */ } }
  await db.runAsync('DELETE FROM i_queue WHERE payment_id = ?', [id]);
  return transition(db, id, 'cancelled', 'user', now);
}

// ---------- Remboursements, codes promo, parrainage ----------
export async function requestRefund(db: SQLiteDatabase, paymentId: string, reason: string, billing: BillingTransport, now = Date.now()): Promise<{ ok: boolean; sent: boolean }> {
  const p = await getPayment(db, paymentId);
  if (!p || p.state !== 'confirmed') return { ok: false, sent: false };
  const open = await db.getFirstAsync<{ id: string }>("SELECT id FROM i_refunds WHERE payment_id = ? AND state IN ('requested','sent')", [paymentId]);
  if (open) return { ok: true, sent: false };
  const id = `rf_${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  await db.runAsync('INSERT INTO i_refunds (id, payment_id, user_id, reason, state, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [id, paymentId, p.userId, reason.trim().slice(0, 500), 'requested', now, now]);
  try {
    const r = await billing.requestRefund(paymentId, reason.trim().slice(0, 500));
    if (r.accepted && !r.simulated) { await db.runAsync("UPDATE i_refunds SET state = 'sent', updated_at = ? WHERE id = ?", [now, id]); return { ok: true, sent: true }; }
  } catch { /* reste « demandé » : renvoyé plus tard */ }
  return { ok: true, sent: false };
}
export async function listRefunds(db: SQLiteDatabase, userId: string) {
  return db.getAllAsync<{ id: string; payment_id: string; state: string; created_at: number }>('SELECT id, payment_id, state, created_at FROM i_refunds WHERE user_id = ? ORDER BY created_at DESC', [userId]);
}

export type PromoOutcome = { ok: boolean; reason?: 'format' | 'simulation' | 'rejected' | 'offline'; label?: string | null; trial?: boolean };
/** Un code n'est « accepté » que si le serveur le valide ; aucune remise n'est calculée localement. */
export async function applyPromo(db: SQLiteDatabase, userId: string, raw: string, billing: BillingTransport, online: boolean, now = Date.now()): Promise<PromoOutcome> {
  const code = normalizePromo(raw);
  if (!isPromoShape(code)) return { ok: false, reason: 'format' };
  if (!online) return { ok: false, reason: 'offline' };
  let res;
  try { res = await billing.validatePromo(code); } catch { return { ok: false, reason: 'offline' }; }
  if (res.simulated) return { ok: false, reason: 'simulation' };
  await db.runAsync(
    `INSERT INTO i_promos (id, user_id, code, status, label, trial, simulated, created_at) VALUES (?,?,?,?,?,?,0,?)
     ON CONFLICT(user_id, code) DO UPDATE SET status = excluded.status, label = excluded.label, trial = excluded.trial`,
    [`pr_${userId}_${code}`, userId, code, res.valid ? 'accepted' : 'rejected', res.label, res.trial ? 1 : 0, now]);
  return res.valid ? { ok: true, label: res.label, trial: res.trial } : { ok: false, reason: 'rejected' };
}
export const listPromos = (db: SQLiteDatabase, userId: string) =>
  db.getAllAsync<{ code: string; status: string; label: string | null; trial: number }>('SELECT code, status, label, trial FROM i_promos WHERE user_id = ? ORDER BY created_at DESC', [userId]);

/** Parrainage (a1) : la récompense est décidée par le serveur ; l'app n'affiche que l'état confirmé. */
export async function referralState(db: SQLiteDatabase, userId: string) {
  const r = await loadReferral(db, userId);
  return { code: r?.myCode ?? null, redeemedStatus: r?.status ?? null };
}
