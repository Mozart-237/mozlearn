// Analytique prédictive LOCALE, simple et explicable. Aucune promesse : indice indicatif, NON calibré.
//   précision lissée  a = (bonnes + 1) / (réponses + 2)           (Laplace)
//   régularité        r = jours actifs / jours de la fenêtre
//   indice de préparation  P = wA * a + wR * r        (par défaut wA = 0,6 ; wR = 0,4 : choix arbitraires, réglables)
//   intervalle : bornes de Wilson (95 %) sur la précision, régularité inchangée.
export type PredictWeights = { accuracy: number; regularity: number };
export const DEFAULT_WEIGHTS: PredictWeights = { accuracy: 0.6, regularity: 0.4 };

export type ReadinessInput = { correct: number; answered: number; activeDays: number; windowDays: number; minAnswers: number; weights?: PredictWeights };
export type Readiness =
  | { status: 'insufficient'; answered: number; needed: number }
  | { status: 'ok'; index: number; low: number; high: number; accuracy: number; regularity: number; parts: { accuracy: number; regularity: number }; answered: number; weights: PredictWeights };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const pct = (x: number) => Math.round(clamp01(x) * 100);

export function wilson(correct: number, n: number, z = 1.96): { low: number; high: number } {
  if (n <= 0) return { low: 0, high: 1 };
  const p = correct / n; const z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { low: clamp01(centre - half), high: clamp01(centre + half) };
}

export function readiness(i: ReadinessInput): Readiness {
  if (i.answered < i.minAnswers || i.answered <= 0) return { status: 'insufficient', answered: i.answered, needed: i.minAnswers };
  const w = i.weights ?? DEFAULT_WEIGHTS;
  const sum = w.accuracy + w.regularity || 1;
  const wa = w.accuracy / sum; const wr = w.regularity / sum;
  const accuracy = (i.correct + 1) / (i.answered + 2);
  const regularity = clamp01(i.activeDays / Math.max(1, i.windowDays));
  const ci = wilson(i.correct, i.answered);
  const index = wa * accuracy + wr * regularity;
  return { status: 'ok', index: pct(index), low: pct(wa * ci.low + wr * regularity), high: pct(wa * ci.high + wr * regularity), accuracy: pct(accuracy), regularity: pct(regularity), parts: { accuracy: pct(wa * accuracy), regularity: pct(wr * regularity) }, answered: i.answered, weights: { accuracy: wa, regularity: wr } };
}

export type DropoutLevel = 'unknown' | 'low' | 'medium' | 'high';
/** Risque d'abandon : jours sans activité comparés au rythme habituel (médiane des écarts) ; seuils réglables. */
export function dropoutRisk(activeDayKeys: string[], todayKey: string, t = { mediumDays: 3, highDays: 7 }): { level: DropoutLevel; daysSince: number | null; medianGap: number | null } {
  const days = [...new Set(activeDayKeys)].sort();
  if (days.length < 3) return { level: 'unknown', daysSince: days.length ? dayDiff(days[days.length - 1], todayKey) : null, medianGap: null };
  const gaps = days.slice(1).map((d, k) => dayDiff(days[k], d)).sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  const since = dayDiff(days[days.length - 1], todayKey);
  const mediumAt = Math.max(t.mediumDays, median * 2); const highAt = Math.max(t.highDays, median * 3);
  return { level: since >= highAt ? 'high' : since >= mediumAt ? 'medium' : 'low', daysSince: since, medianGap: median };
}
function dayDiff(a: string, b: string): number { return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000); }

/** Répartition du temps de révision : proportionnelle au besoin (1 - maîtrise + plancher). Somme exacte. */
export function allocateMinutes(topics: { id: string; mastery: number }[], totalMinutes: number, step = 5): { id: string; minutes: number }[] {
  if (!topics.length || totalMinutes < step) return [];
  const w = topics.map((t) => 1 - clamp01(t.mastery) + 0.05);
  const sw = w.reduce((a, b) => a + b, 0);
  const units = Math.floor(totalMinutes / step);
  const raw = w.map((x) => (x / sw) * units);
  const base = raw.map(Math.floor);
  let rest = units - base.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f);
  for (const o of order) { if (rest <= 0) break; base[o.i] += 1; rest -= 1; }
  return topics.map((t, i) => ({ id: t.id, minutes: base[i] * step })).filter((x) => x.minutes > 0).sort((a, b) => b.minutes - a.minutes);
}
