// Lot c2 : logique pure du parcours adaptatif (points faibles, replanification, vue hebdomadaire, parcours spéciaux, fiche de la veille).
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const DAY_MS = 86400000;
const parse = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); };
export const fmtDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fmtDay(parse(d) + n * DAY_MS);
export const diffDays = (from: string, to: string) => Math.round((parse(to) - parse(from)) / DAY_MS);
export const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && fmtDay(parse(d)) === d;
export const weekday = (d: string) => new Date(parse(d)).getUTCDay();
/** Lundi de la semaine contenant d. */
export const mondayOf = (d: string) => addDays(d, -((weekday(d) + 6) % 7));

// ---------- Points faibles et chapitres à revoir ----------
export type TopicStat = { topicId: string; name: string; attempts: number; correct: number; mastery: number; nextReviewAt: number | null };
export const MIN_ATTEMPTS = 3;

/** Points faibles : seulement les thèmes avec assez de réponses (sinon aucune conclusion). */
export function rankWeak(stats: TopicStat[], limit = 5, minAttempts = MIN_ATTEMPTS): TopicStat[] {
  return stats.filter((s) => s.attempts >= minAttempts).sort((a, b) => a.mastery - b.mastery || b.attempts - a.attempts).slice(0, limit);
}
/** Chapitres dont la révision espacée est échue. */
export function dueTopics(stats: TopicStat[], now: number): TopicStat[] {
  return stats.filter((s) => s.nextReviewAt !== null && s.nextReviewAt <= now).sort((a, b) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0));
}

// ---------- Replanification après des jours manqués ----------
export type PlanRow = { id: string; planned_date: string; kind: string; duration_min: number | null; status: string };
export const DEFAULT_MINUTES = 15;
const dur = (i: PlanRow) => i.duration_min ?? DEFAULT_MINUTES;

export function missedItems(items: PlanRow[], today: string): PlanRow[] {
  return items.filter((i) => i.status === 'todo' && i.kind !== 'rest' && i.planned_date < today).sort((a, b) => a.planned_date.localeCompare(b.planned_date));
}

/** Répartit les tâches manquées sur les prochains jours avant l'épreuve, sans dépasser le temps quotidien (jours de repos évités). */
export function replan(items: PlanRow[], today: string, examDate: string, dailyMinutes: number, restWeekdays: number[] = []): { moves: { id: string; to: string }[]; unplaced: string[] } {
  const missed = missedItems(items, today);
  const load = new Map<string, number>();
  for (const i of items) if (i.status === 'todo' && i.planned_date >= today && i.kind !== 'rest') load.set(i.planned_date, (load.get(i.planned_date) ?? 0) + dur(i));
  const moves: { id: string; to: string }[] = [];
  const unplaced: string[] = [];
  const last = diffDays(today, examDate); // jours disponibles : today .. examDate - 1
  for (const m of missed) {
    let placed = false;
    for (let k = 0; k < last && !placed; k++) {
      const day = addDays(today, k);
      if (restWeekdays.includes(weekday(day)) && last - k > 3) continue;
      const cur = load.get(day) ?? 0;
      if (cur === 0 || cur + dur(m) <= dailyMinutes) { load.set(day, cur + dur(m)); moves.push({ id: m.id, to: day }); placed = true; }
    }
    if (!placed) unplaced.push(m.id);
  }
  return { moves, unplaced };
}

// ---------- Vue hebdomadaire ----------
export function weekDays(start: string): string[] { return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }
export function groupByDay<T extends { planned_date: string; duration_min: number | null }>(items: T[], days: string[]): { day: string; items: T[]; minutes: number }[] {
  return days.map((day) => {
    const list = items.filter((i) => i.planned_date === day);
    return { day, items: list, minutes: list.reduce((s, i) => s + (i.duration_min ?? 0), 0) };
  });
}

// ---------- Parcours spéciaux (plans J-90, J-30, J-7, J-1, rattrapage, révision éclair) ----------
export const SPECIAL_KINDS = ['j90', 'j30', 'j7', 'j1', 'catchup', 'flash'] as const;
export type SpecialKind = (typeof SPECIAL_KINDS)[number];
/** [clé de modèle, jours avant l'épreuve] (j90 j30 j7 j1) ou [clé, jours après le démarrage] (catchup flash). */
export const SPECIAL_TEMPLATES: Record<SpecialKind, [string, number][]> = {
  j90: [['diag', 90], ['plan', 89], ['foundations', 75], ['notebook', 60], ['mock', 45], ['weak', 35]],
  j30: [['formulas', 30], ['mock', 25], ['weak', 20], ['rhythm', 14], ['mock2', 10], ['sheets', 8]],
  j7: [['weak', 7], ['mock', 6], ['errors', 5], ['formulas', 4], ['timing', 3], ['logistics', 2]],
  j1: [['sheet', 1], ['logistics', 1], ['light', 1], ['sleep', 1], ['dayof', 0]],
  catchup: [['triage', 0], ['essentials', 1], ['drill', 3], ['mock', 5], ['errors', 7]],
  flash: [['sheet', 0], ['errors', 0], ['qcm', 0], ['rest', 0]],
};
const EXAM_RELATIVE: SpecialKind[] = ['j90', 'j30', 'j7', 'j1'];

export function suggestKind(daysLeft: number | null): SpecialKind | null {
  if (daysLeft === null || daysLeft < 0) return null;
  if (daysLeft <= 1) return 'j1';
  if (daysLeft <= 7) return 'j7';
  if (daysLeft <= 30) return 'j30';
  return 'j90';
}

/** Tâches datées d'un parcours ; une date déjà passée est ramenée à aujourd'hui, jamais après l'épreuve. */
export function buildSpecialTasks(kind: SpecialKind, examDate: string | null, today: string): { tpl_key: string; due_date: string; position: number }[] {
  return SPECIAL_TEMPLATES[kind].map(([tpl_key, n], position) => {
    let due = EXAM_RELATIVE.includes(kind) && examDate ? addDays(examDate, -n) : addDays(today, n);
    if (due < today) due = today;
    if (examDate && due > examDate) due = examDate;
    return { tpl_key, due_date: due, position };
  });
}

// ---------- Fiche de révision de la veille ----------
export type Memo = { id: string; title: string; formula: string; pinned: number };
export type EveSheet = {
  daysLeft: number | null;
  memos: Memo[];
  weak: string[];
  formulas: { topic: string; text: string }[];
  notebookDue: number;
  empty: boolean;
};
/** Assemble la fiche à partir des données de la personne uniquement ; aucune valeur inventée. */
export function buildEveSheet(i: { daysLeft: number | null; memos: Memo[]; weak: TopicStat[]; formulas: { topic: string; text: string }[]; notebookDue: number }): EveSheet {
  const memos = [...i.memos].sort((a, b) => b.pinned - a.pinned || a.title.localeCompare(b.title)).slice(0, 12);
  const weak = i.weak.slice(0, 5).map((w) => w.name);
  const formulas = i.formulas.filter((f) => f.text.trim()).slice(0, 5);
  return { daysLeft: i.daysLeft, memos, weak, formulas, notebookDue: i.notebookDue, empty: !memos.length && !weak.length && !formulas.length && i.notebookDue === 0 };
}
export function validateMemo(m: { title: string; formula: string }): 'title' | 'formula' | null {
  if (!m.title.trim()) return 'title';
  if (!m.formula.trim()) return 'formula';
  return null;
}
