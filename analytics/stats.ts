// Calculs purs du suivi (sans React ni Expo) : séries, régularité, tendances, tracé SVG.
export const DAY_MS = 86400000;
export const dayKey = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** n jours se terminant au jour de `endMs` (inclus), du plus ancien au plus récent. */
export function lastDays(endMs: number, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(dayKey(endMs - i * DAY_MS));
  return out;
}

export function accuracy(correct: number, answered: number): number | null {
  return answered > 0 ? Math.round((correct / answered) * 100) : null;
}

export function currentStreak(active: Set<string>, todayMs: number): number {
  let n = 0;
  // la série reste en cours si aujourd'hui n'est pas encore étudié mais hier l'était
  let cursor = active.has(dayKey(todayMs)) ? todayMs : todayMs - DAY_MS;
  while (active.has(dayKey(cursor))) { n += 1; cursor -= DAY_MS; }
  return n;
}

export function longestStreak(active: Set<string>): number {
  const days = [...active].sort();
  let best = 0; let run = 0; let prev: number | null = null;
  for (const d of days) {
    const ms = Date.parse(`${d}T00:00:00Z`);
    run = prev !== null && ms - prev === DAY_MS ? run + 1 : 1;
    best = Math.max(best, run); prev = ms;
  }
  return best;
}

export type Direction = 'up' | 'down' | 'flat';
export function compareSelf(current: number | null, previous: number | null): { delta: number | null; dir: Direction | null } {
  if (current === null || previous === null) return { delta: null, dir: null };
  const delta = Math.round((current - previous) * 10) / 10;
  return { delta, dir: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat' };
}

/** Tendance d'une série (valeurs nulles ignorées) : pente des moindres carrés, seuil relatif de 5 %. */
export function trend(values: (number | null)[]): Direction | null {
  const pts = values.map((v, i) => (v === null ? null : { x: i, y: v })).filter((p): p is { x: number; y: number } => p !== null);
  if (pts.length < 3) return null;
  const n = pts.length; const mx = pts.reduce((s, p) => s + p.x, 0) / n; const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (den === 0) return 'flat';
  const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / den;
  const span = pts[pts.length - 1].x - pts[0].x || 1;
  const scale = Math.max(Math.abs(my), 1);
  const rel = (slope * span) / scale;
  return rel > 0.05 ? 'up' : rel < -0.05 ? 'down' : 'flat';
}

export type SeriesSummary = { first: number; last: number; min: number; max: number; count: number };
export function summarize(values: (number | null)[]): SeriesSummary | null {
  const v = values.filter((x): x is number => x !== null);
  if (v.length === 0) return null;
  return { first: v[0], last: v[v.length - 1], min: Math.min(...v), max: Math.max(...v), count: v.length };
}

/** Tracé SVG d'une courbe ; les valeurs nulles interrompent la ligne. Renvoie les segments et les points. */
export function linePath(values: (number | null)[], w: number, h: number, pad = 8, yMax?: number): { d: string; points: { x: number; y: number; v: number }[] } {
  const nums = values.filter((x): x is number => x !== null);
  const top = yMax ?? Math.max(1, ...nums);
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
  const points: { x: number; y: number; v: number }[] = [];
  let d = ''; let pen = false;
  values.forEach((v, i) => {
    if (v === null) { pen = false; return; }
    const x = values.length > 1 ? pad + step * i : w / 2;
    const y = h - pad - (Math.min(v, top) / top) * (h - pad * 2);
    points.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, v });
    d += `${pen ? 'L' : 'M'}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10} `;
    pen = true;
  });
  return { d: d.trim(), points };
}

export function sum(a: number[]): number { return a.reduce((s, x) => s + x, 0); }
