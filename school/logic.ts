// Logique pure de l'espace école : seuil d'anonymat, taux d'achèvement, export CSV sûr.
/** En dessous de ce nombre d'élèves, les agrégats ne sont pas affichés (aucune donnée individuelle déductible). */
export const MIN_COHORT = 5;
export type StatRow = { memberCount: number; doneCount: number; avgPercent: number | null };
export type AggView = { hidden: true; reason: 'no_data' | 'too_small' } | { hidden: false; memberCount: number; donePct: number; avgPercent: number | null };
export function aggregateView(s: StatRow | null): AggView {
  if (!s) return { hidden: true, reason: 'no_data' };
  if (s.memberCount < MIN_COHORT) return { hidden: true, reason: 'too_small' };
  return { hidden: false, memberCount: s.memberCount, donePct: Math.round((Math.min(s.doneCount, s.memberCount) / s.memberCount) * 100), avgPercent: s.avgPercent === null ? null : Math.round(s.avgPercent) };
}
/** Neutralise l'injection de formule des tableurs et échappe les guillemets. */
export function csvCell(v: string | number | null): string {
  let s = v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCsv = (rows: (string | number | null)[][]): string => rows.map((r) => r.map(csvCell).join(',')).join('\n');
export const validTitle = (s: string) => s.trim().length >= 2 && s.trim().length <= 120;
