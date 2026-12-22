// Lot c3 : tableau blanc / brouillon. Logique pure des traits (tracé, gomme par trait, annuler / rétablir, sérialisation).
export type Pt = [number, number];
export type Stroke = { id: string; color: string; width: number; pts: Pt[] };
export type Board = { strokes: Stroke[]; undone: Stroke[] };

/** Couleurs de stylo : jetons sémantiques (résolus en couleurs du thème par l'écran), jamais de couleur en dur dans la base. */
export const PEN_COLORS = ['ink', 'primary', 'danger', 'success', 'warning'] as const;
export type PenColor = (typeof PEN_COLORS)[number];
export const PEN_WIDTHS = [2, 4, 8] as const;
export const MAX_POINTS = 5000;
export const MAX_STROKES = 500;

export const emptyBoard = (): Board => ({ strokes: [], undone: [] });
const r1 = (n: number) => Math.round(n * 10) / 10;

export function addStroke(b: Board, s: Stroke): Board {
  if (s.pts.length === 0) return b;
  const pts: Pt[] = s.pts.slice(0, MAX_POINTS).map(([x, y]) => [r1(x), r1(y)]);
  const strokes = [...b.strokes, { ...s, pts }].slice(-MAX_STROKES);
  return { strokes, undone: [] };
}
export function undo(b: Board): Board {
  if (!b.strokes.length) return b;
  const last = b.strokes[b.strokes.length - 1];
  return { strokes: b.strokes.slice(0, -1), undone: [...b.undone, last] };
}
export function redo(b: Board): Board {
  if (!b.undone.length) return b;
  const last = b.undone[b.undone.length - 1];
  return { strokes: [...b.strokes, last], undone: b.undone.slice(0, -1) };
}
export function clearBoard(b: Board): Board {
  // « tout effacer » reste annulable : les traits passent dans la pile de rétablissement (ordre inverse)
  return { strokes: [], undone: [...b.undone, ...b.strokes].slice(-MAX_STROKES) };
}

function distSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
/** Gomme : supprime les traits passant à moins de `radius` du point. Annulable. */
export function eraseAt(b: Board, p: Pt, radius: number): Board {
  const hit = (s: Stroke) => s.pts.length === 1 ? Math.hypot(s.pts[0][0] - p[0], s.pts[0][1] - p[1]) <= radius + s.width / 2
    : s.pts.some((q, i) => i > 0 && distSeg(p, s.pts[i - 1], q) <= radius + s.width / 2);
  const kept = b.strokes.filter((s) => !hit(s));
  if (kept.length === b.strokes.length) return b;
  const removed = b.strokes.filter((s) => hit(s));
  return { strokes: kept, undone: [...b.undone, ...removed].slice(-MAX_STROKES) };
}

/** Chemin SVG ; un point isolé devient un petit segment pour rester visible. */
export function pathD(pts: Pt[]): string {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0][0]} ${pts[0][1]}l0.01 0`;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const mx = r1((pts[i][0] + pts[i + 1][0]) / 2), my = r1((pts[i][1] + pts[i + 1][1]) / 2);
    d += `Q${pts[i][0]} ${pts[i][1]} ${mx} ${my}`;
  }
  const l = pts[pts.length - 1];
  return `${d}L${l[0]} ${l[1]}`;
}

export const serialize = (strokes: Stroke[]): string => JSON.stringify(strokes);
export function deserialize(json: string | null | undefined): Stroke[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v.filter((s) => s && typeof s.id === 'string' && typeof s.color === 'string' && typeof s.width === 'number' && Array.isArray(s.pts)
      && s.pts.every((p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n)))).slice(-MAX_STROKES);
  } catch { return []; }
}
