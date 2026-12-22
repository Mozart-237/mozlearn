// Logique pure (sans React/Expo) des écrits et oraux d2.
export const LEVELS = 4; // niveaux 0..4 par critère
export const WRITTEN_KINDS = ['dissertation', 'contraction', 'culture', 'admin', 'composition'] as const;
export const ORAL_KINDS = ['interview', 'situation', 'presentation'] as const;

/** Mots = suites de caractères séparées par des blancs et contenant au moins une lettre/chiffre. Convention indicative. */
export function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export type WordStatus = 'none' | 'under' | 'ok' | 'over';
/** tolerance = marge indicative réglable (défaut 10 %), pas une règle officielle. */
export function wordStatus(count: number, target: number | null | undefined, tolerance = 0.1): WordStatus {
  if (!target || target <= 0) return 'none';
  if (count < target * (1 - tolerance)) return 'under';
  if (count > target * (1 + tolerance)) return 'over';
  return 'ok';
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}

export type TimeLevel = 'free' | 'ok' | 'warn' | 'over';
export function timeLevel(elapsed: number, limit: number | null | undefined): TimeLevel {
  if (!limit) return 'free';
  if (elapsed >= limit) return 'over';
  return limit - elapsed <= Math.max(60, limit * 0.1) ? 'warn' : 'ok';
}

/** Sauvegarde automatique : seulement si le contenu a changé et après une pause de frappe. */
export function shouldAutosave(saved: { plan: string; body: string }, cur: { plan: string; body: string }, lastEditAt: number, now: number, debounceMs = 1500): boolean {
  if (saved.plan === cur.plan && saved.body === cur.body) return false;
  return now - lastEditAt >= debounceMs;
}

export type Criterion = { id: string; key?: string; label?: string; weight: number };
export type RubricRow = { id: string; kind: string; name: string; criteria: string; source: string; max_score: number | null; verified: number; reviewed: number };
export function parseCriteria(json: string): Criterion[] {
  try {
    const a = JSON.parse(json);
    return Array.isArray(a) ? a.filter((c) => c && typeof c.id === 'string' && typeof c.weight === 'number' && c.weight > 0) : [];
  } catch { return []; }
}

/** Pourcentage pondéré d'une auto-évaluation ; null tant qu'un critère n'est pas noté. */
export function scoreRubric(criteria: Criterion[], scores: Record<string, number>): number | null {
  if (!criteria.length) return null;
  let tot = 0, got = 0;
  for (const c of criteria) {
    const v = scores[c.id];
    if (typeof v !== 'number' || v < 0 || v > LEVELS) return null;
    tot += c.weight * LEVELS;
    got += c.weight * v;
  }
  return Math.round((got / tot) * 1000) / 10;
}

/** Note sur le barème SAISI par l'élève (jamais sur un barème supposé). */
export function toGrade(percent: number, maxScore: number | null | undefined): number | null {
  if (maxScore == null || !(maxScore > 0)) return null;
  return Math.round((percent / 100) * maxScore * 100) / 100;
}

/** Barème officiel saisi ou chargé d'un pack : validation stricte, rien n'est complété. */
export function parseOfficialRubric(input: unknown): { criteria: Criterion[]; maxScore: number } {
  const o = input as { maxScore?: unknown; criteria?: unknown };
  if (!o || typeof o !== 'object' || typeof o.maxScore !== 'number' || !(o.maxScore > 0) || !Array.isArray(o.criteria) || !o.criteria.length) throw new Error('invalid_rubric');
  const criteria = o.criteria.map((c: { label?: unknown; weight?: unknown }, i: number) => {
    if (!c || typeof c.label !== 'string' || !c.label.trim() || typeof c.weight !== 'number' || !(c.weight > 0)) throw new Error('invalid_rubric');
    return { id: `c${i + 1}`, label: c.label.trim(), weight: c.weight };
  });
  return { criteria, maxScore: o.maxScore };
}

export type ProgressInput = { kind: string; percent: number | null; words?: number; at: number };
export type KindProgress = { kind: string; count: number; graded: number; average: number | null; trend: 'up' | 'down' | 'flat' | null };
/** Moyenne et tendance (3 dernières vs précédentes, il faut ≥ 2 + 2 notes) par type d'épreuve. Auto-évaluation. */
export function summarizeProgress(items: ProgressInput[]): KindProgress[] {
  const by = new Map<string, ProgressInput[]>();
  for (const it of items) by.set(it.kind, [...(by.get(it.kind) ?? []), it]);
  return [...by.entries()].map(([kind, list]) => {
    const g = list.filter((x) => x.percent != null).sort((a, b) => a.at - b.at).map((x) => x.percent as number);
    const average = g.length ? Math.round((g.reduce((a, b) => a + b, 0) / g.length) * 10) / 10 : null;
    let trend: KindProgress['trend'] = null;
    if (g.length >= 4) {
      const last = g.slice(-3), prev = g.slice(0, -3);
      const d = last.reduce((a, b) => a + b, 0) / last.length - prev.reduce((a, b) => a + b, 0) / prev.length;
      trend = Math.abs(d) < 3 ? 'flat' : d > 0 ? 'up' : 'down';
    }
    return { kind, count: list.length, graded: g.length, average, trend };
  }).sort((a, b) => a.kind.localeCompare(b.kind));
}
