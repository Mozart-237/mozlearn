// Lot b2 : logique pure du financement (échéances de bourses, simulateur de prêt, aide à la rédaction).
import { daysUntil } from '../postexam2/logic';

export const SCHOL_KINDS = ['national', 'international', 'other'] as const;
export const SCHOL_STATUSES = ['watch', 'preparing', 'submitted', 'won', 'lost'] as const;

export type ScholLite = { id: string; deadline?: string | null; status: string };
/** Tri par échéance : dates à venir d'abord, puis sans date, puis passées. Les dossiers clos (won/lost) en dernier. */
export function sortByDeadline<T extends ScholLite>(list: T[], today: string): T[] {
  const rank = (s: T) => {
    if (s.status === 'won' || s.status === 'lost') return 3;
    const d = daysUntil(s.deadline, today);
    return d === null ? 1 : d < 0 ? 2 : 0;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || (daysUntil(a.deadline, today) ?? 0) - (daysUntil(b.deadline, today) ?? 0));
}
export function upcoming<T extends ScholLite>(list: T[], today: string, withinDays: number): T[] {
  return list.filter((s) => s.status !== 'won' && s.status !== 'lost' && s.status !== 'submitted').filter((s) => { const d = daysUntil(s.deadline, today); return d !== null && d >= 0 && d <= withinDays; });
}

export type LoanInput = { principal: number; annualRatePct: number; months: number };
export type LoanResult = { payment: number; totalPaid: number; totalInterest: number; schedule: { n: number; payment: number; interest: number; principal: number; balance: number }[] };
export function validateLoan(i: LoanInput): 'principal' | 'rate' | 'months' | null {
  if (!(i.principal > 0) || !Number.isFinite(i.principal)) return 'principal';
  if (!(i.annualRatePct >= 0) || !Number.isFinite(i.annualRatePct)) return 'rate';
  if (!Number.isInteger(i.months) || i.months < 1 || i.months > 600) return 'months';
  return null;
}
/** Calcul d'amortissement à mensualités constantes, à partir des seules valeurs saisies. Ce n'est pas une offre. */
export function simulateLoan(i: LoanInput): LoanResult | null {
  if (validateLoan(i)) return null;
  const r = i.annualRatePct / 100 / 12;
  const payment = r === 0 ? i.principal / i.months : (i.principal * r) / (1 - Math.pow(1 + r, -i.months));
  let balance = i.principal;
  const schedule: LoanResult['schedule'] = [];
  for (let n = 1; n <= i.months; n++) {
    const interest = balance * r;
    const principal = n === i.months ? balance : payment - interest;
    balance = n === i.months ? 0 : balance - principal;
    schedule.push({ n, payment: c2(principal + interest), interest: c2(interest), principal: c2(principal), balance: c2(Math.max(balance, 0)) });
  }
  const totalPaid = schedule.reduce((a, s) => a + s.payment, 0);
  return { payment: c2(payment), totalPaid: c2(totalPaid), totalInterest: c2(totalPaid - i.principal), schedule };
}
const c2 = (n: number) => Math.round(n * 100) / 100;
/** Part de la mensualité dans les ressources mensuelles déclarées (information, sans seuil ni verdict). */
export function burdenPct(payment: number, monthlyResources: number): number | null {
  return monthlyResources > 0 ? Math.round((payment / monthlyResources) * 1000) / 10 : null;
}

export const DOC_KINDS = ['letter', 'cv'] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export const PLACEHOLDER_RE = /\[[^\]\n]{1,60}\]/g;
export type DocCheck = { words: number; paragraphs: number; placeholders: string[]; overBy: number | null; underBy: number | null };
export function wordCount(s: string): number { return (s.match(/\S+/g) ?? []).length; }
export function checkDoc(content: string, maxWords?: number | null): DocCheck {
  const words = wordCount(content);
  return {
    words, paragraphs: content.split(/\n\s*\n/).filter((p) => p.trim()).length,
    placeholders: [...new Set(content.match(PLACEHOLDER_RE) ?? [])],
    overBy: maxWords && words > maxWords ? words - maxWords : null, underBy: null,
  };
}
export function readyToSend(c: DocCheck): boolean { return c.words > 0 && c.placeholders.length === 0 && c.overBy === null; }
/** Rassemble un modèle : lignes de texte i18n séparées par une ligne vide. */
export function buildSkeleton(parts: string[]): string { return parts.join('\n\n'); }
