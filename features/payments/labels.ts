// Libellés localisés (pur) des paiements.
import type { Messages } from '../../i18n';
import type { Method, PaymentState, PlanKind } from './logic';

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
export function stateLabel(c: Messages['wp_i'], s: PaymentState): string {
  const m: Record<PaymentState, string> = { created: c.sCreated, pending: c.sPending, confirmed: c.sConfirmed, failed: c.sFailed, expired: c.sExpired, refunded: c.sRefunded, disputed: c.sDisputed, cancelled: c.sCancelled };
  return m[s];
}
export function kindLabel(c: Messages['wp_i'], k: PlanKind): string {
  const m: Record<PlanKind, string> = { free: c.kFree, monthly: c.kMonthly, annual: c.kAnnual, exam_pack: c.kExam, day: c.kDay, week: c.kWeek, family: c.kFamily, school: c.kSchool };
  return m[k];
}
export function methodLabel(c: Messages['wp_i'], m: Method): string {
  const x: Record<Method, string> = { mobile_money: c.mMobile, card: c.mCard, voucher: c.mVoucher, agent: c.mAgent, operator_bill: c.mBill };
  return x[m];
}
export function refundLabel(c: Messages['wp_i'], s: string): string {
  return s === 'sent' ? c.rfSent : s === 'approved' ? c.rfApproved : s === 'rejected' ? c.rfRejected : c.rfRequested;
}
export function startDeniedText(c: Messages['wp_i'], r: 'no_price' | 'minor_consent' | 'locked' | 'bad_phone' | 'bad_operator'): string {
  return r === 'no_price' ? c.cNoPrice : r === 'minor_consent' ? c.cNeedConsent : r === 'locked' ? c.cLocked : r === 'bad_phone' ? c.cBadPhone : c.cBadOperator;
}
export const dayText = (ms: number, lang: string) => { try { return new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return new Date(ms).toISOString().slice(0, 10); } };
