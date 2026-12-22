// Logique pure des paiements (sans React ni Expo) : machine à états, reçus signés (forme), réconciliation, fraude, rappels.
export const PAYMENT_STATES = ['created', 'pending', 'confirmed', 'failed', 'expired', 'cancelled', 'refunded', 'disputed'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];
export const METHODS = ['mobile_money', 'card', 'voucher', 'agent', 'operator_bill'] as const;
export type Method = (typeof METHODS)[number];
// Identifiants d'opérateurs mobile money (listés par le cahier des charges, section 9.2) ; aucune commission ni taux.
export const OPERATORS = ['orange', 'mtn', 'wave', 'mpesa', 'airtel'] as const;
export type PlanKind = 'free' | 'monthly' | 'annual' | 'exam_pack' | 'day' | 'week' | 'family' | 'school';
export const PLAN_KINDS: PlanKind[] = ['free', 'monthly', 'annual', 'exam_pack', 'day', 'week', 'family', 'school'];

const TRANSITIONS: Record<PaymentState, PaymentState[]> = {
  created: ['pending', 'failed', 'expired', 'cancelled'],
  pending: ['confirmed', 'failed', 'expired', 'cancelled'],
  confirmed: ['refunded', 'disputed'],
  disputed: ['confirmed', 'refunded'],
  failed: [], expired: [], cancelled: [], refunded: [],
};
export const canTransition = (from: PaymentState, to: PaymentState) => TRANSITIONS[from].includes(to);
export const isOpen = (s: PaymentState) => s === 'created' || s === 'pending';
export const isFinalFailure = (s: PaymentState) => s === 'failed' || s === 'expired' || s === 'cancelled';
export const isPaymentState = (s: unknown): s is PaymentState => typeof s === 'string' && (PAYMENT_STATES as readonly string[]).includes(s);

export function newIdemKey(userId: string, planId: string, rand: () => number = Math.random, now = Date.now()): string {
  return `idem_${userId}_${planId}_${now.toString(36)}${Math.floor(rand() * 1e9).toString(36)}`;
}

// ---------- Plans ----------
export type PlanRow = {
  id: string; code: string; kind: PlanKind; title: string; priceAmount: number | null; priceCurrency: string | null;
  country: string | null; examDate: number | null; example: boolean; source: 'config' | 'server' | 'example';
};
/** Plans d'exemple : AUCUN prix. Servent uniquement à montrer la structure tant que le catalogue est vide. */
export const EXAMPLE_PLANS: PlanRow[] = (['free', 'monthly', 'annual', 'exam_pack', 'week', 'day'] as PlanKind[]).map((k) => ({
  id: `example_${k}`, code: k === 'free' ? 'free' : 'premium', kind: k, title: `Exemple — à remplacer (${k})`,
  priceAmount: null, priceCurrency: null, country: null, examDate: null, example: true, source: 'example' as const,
}));

export function priceText(amount: number | null, currency: string | null, notCommunicated: string): string {
  if (amount === null || !Number.isFinite(amount) || amount < 0 || !currency) return notCommunicated;
  return `${amount} ${currency}`;
}
export const isPayable = (p: Pick<PlanRow, 'kind' | 'priceAmount' | 'priceCurrency' | 'example'>) =>
  p.kind !== 'free' && !p.example && p.priceAmount !== null && p.priceAmount > 0 && !!p.priceCurrency;

/** Valide une configuration de plans (fichier du propriétaire ou réponse serveur). Les lignes invalides sont écartées. */
export function parsePlans(raw: unknown, source: 'config' | 'server'): PlanRow[] {
  const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as { plans?: unknown }).plans) ? (raw as { plans: unknown[] }).plans : []);
  const out: PlanRow[] = [];
  for (const r of list as Record<string, unknown>[]) {
    if (!r || typeof r.id !== 'string' || !r.id || typeof r.title !== 'string' || !PLAN_KINDS.includes(r.kind as PlanKind)) continue;
    const amount = typeof r.priceAmount === 'number' && Number.isFinite(r.priceAmount) && r.priceAmount >= 0 ? r.priceAmount : null;
    const cur = typeof r.priceCurrency === 'string' && /^[A-Za-z]{3,5}$/.test(r.priceCurrency) ? r.priceCurrency.toUpperCase() : null;
    out.push({
      id: r.id.slice(0, 64), code: typeof r.code === 'string' && r.code ? r.code : (r.kind === 'free' ? 'free' : 'premium'), kind: r.kind as PlanKind,
      title: r.title.slice(0, 120), priceAmount: amount !== null && cur ? amount : null, priceCurrency: amount !== null && cur ? cur : null,
      country: typeof r.country === 'string' ? r.country.slice(0, 3).toUpperCase() : null,
      examDate: typeof r.examDate === 'number' ? r.examDate : null, example: r.example === true, source,
    });
  }
  return out;
}

// ---------- Reçus signés (vérification de FORME ; la signature est vérifiée par le serveur, aucun secret dans l'app) ----------
export type Receipt = { paymentId: string; userId: string; planId: string; validUntil: number | null; issuedAt: number; number: string | null; signature: string; alg: string };
export type ReceiptCheck = { ok: true; receipt: Receipt } | { ok: false; reason: 'shape' | 'signature' | 'mismatch' | 'future' | 'already_expired' };
const SIG = /^[A-Za-z0-9_\-+/=.]{32,2048}$/;
export function checkReceipt(raw: unknown, expect: { paymentId: string; userId: string; planId: string }, now: number): ReceiptCheck {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') return { ok: false, reason: 'shape' };
  if (typeof r.paymentId !== 'string' || typeof r.userId !== 'string' || typeof r.planId !== 'string' || typeof r.issuedAt !== 'number') return { ok: false, reason: 'shape' };
  if (r.validUntil !== null && r.validUntil !== undefined && typeof r.validUntil !== 'number') return { ok: false, reason: 'shape' };
  if (typeof r.signature !== 'string' || !SIG.test(r.signature) || typeof r.alg !== 'string' || !r.alg) return { ok: false, reason: 'signature' };
  if (r.paymentId !== expect.paymentId || r.userId !== expect.userId || r.planId !== expect.planId) return { ok: false, reason: 'mismatch' };
  if (r.issuedAt > now + 5 * 60_000) return { ok: false, reason: 'future' };
  const vu = typeof r.validUntil === 'number' ? r.validUntil : null;
  if (vu !== null && vu <= now) return { ok: false, reason: 'already_expired' };
  return { ok: true, receipt: { paymentId: r.paymentId, userId: r.userId, planId: r.planId, validUntil: vu, issuedAt: r.issuedAt, number: typeof r.number === 'string' ? r.number.slice(0, 64) : null, signature: r.signature, alg: r.alg } };
}

// ---------- Réconciliation : état local vs état serveur ----------
export type RemoteState = PaymentState | 'unknown';
export type ReconcileAction = { kind: 'transition'; to: PaymentState } | { kind: 'keep'; flag?: 'missing_remote' | 'simulation' };
/** Ne propose que des transitions autorisées ; ne rétrograde jamais ; un état confirmé ne devient jamais « en attente ». */
export function reconcileDecision(local: PaymentState, remote: RemoteState): ReconcileAction {
  if (remote === 'unknown') return { kind: 'keep', flag: 'missing_remote' };
  if (remote === local) return { kind: 'keep' };
  return canTransition(local, remote) ? { kind: 'transition', to: remote } : { kind: 'keep' };
}

// ---------- Mineurs ----------
export type GuardianStatusLike = 'none' | 'pending' | 'verified' | 'declined';
export const minorMayPurchase = (minor: boolean, guardian: GuardianStatusLike) => !minor || guardian === 'verified';

// ---------- Fraude locale simple ----------
export const FRAUD = { failWindowMs: 30 * 60_000, failMax: 3, initWindowMs: 10 * 60_000, initMax: 5, lockMs: 15 * 60_000 };
export type FraudEvent = { kind: 'failure' | 'initiate'; at: number };
export function assessFraud(events: FraudEvent[], now: number): { locked: boolean; until: number | null } {
  const fails = events.filter((e) => e.kind === 'failure' && now - e.at < FRAUD.failWindowMs).map((e) => e.at).sort((a, b) => b - a);
  const inits = events.filter((e) => e.kind === 'initiate' && now - e.at < FRAUD.initWindowMs).map((e) => e.at).sort((a, b) => b - a);
  const untils: number[] = [];
  if (fails.length >= FRAUD.failMax) untils.push(fails[0] + FRAUD.lockMs);
  if (inits.length >= FRAUD.initMax) untils.push(inits[0] + FRAUD.lockMs);
  const until = untils.length ? Math.max(...untils) : null;
  return until !== null && until > now ? { locked: true, until } : { locked: false, until: null };
}

// ---------- Expiration / rappels ----------
export type Reminder = { level: 'none' | 'soon' | 'today' | 'expired'; days: number };
export const REMINDER_SOON_DAYS = 7;
export function expiryReminder(validUntil: number | null, now: number): Reminder {
  if (validUntil === null) return { level: 'none', days: 0 };
  if (validUntil <= now) return { level: 'expired', days: 0 };
  const days = Math.ceil((validUntil - now) / 86_400_000);
  return { level: days <= 1 ? 'today' : days <= REMINDER_SOON_DAYS ? 'soon' : 'none', days };
}

export const normalizePromo = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
export const isPromoShape = (code: string) => /^[A-Z0-9-]{4,24}$/.test(code);
export const maskPhone = (raw: string): string | null => { const d = raw.replace(/\D/g, ''); return d.length >= 6 && d.length <= 15 ? `••••${d.slice(-2)}` : null; };
export const isPhoneShape = (raw: string) => maskPhone(raw) !== null;
