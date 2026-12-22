import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { enqueueChange } from '../../sync/queue';
import { accuracy } from './stats';
import { loadWindow, requireUser } from './repository';

export type GoalMetric = 'minutes_week' | 'answers_week' | 'active_days_week' | 'accuracy_pct' | 'custom';
export const GOAL_METRICS: GoalMetric[] = ['minutes_week', 'answers_week', 'active_days_week', 'accuracy_pct', 'custom'];
/** Précision : calculée seulement à partir de ce nombre de réponses, sinon « non mesurable ». */
export const MIN_ANSWERS_FOR_ACCURACY = 10;

export type Goal = { id: string; title: string; metric: GoalMetric; target: number; current: number; dueDate: string | null; status: 'active' | 'done' | 'archived'; milestones: Milestone[] };
export type Milestone = { id: string; goalId: string; title: string; dueDate: string | null; doneAt: number | null };
export type WeekSnapshot = { minutes: number; answers: number; activeDays: number; accuracyPct: number | null; answeredForAccuracy: number };

/** Valeur actuelle d'un objectif (null = non mesurable faute de données). */
export function goalValue(g: Pick<Goal, 'metric' | 'current'>, w: WeekSnapshot): number | null {
  switch (g.metric) {
    case 'minutes_week': return w.minutes;
    case 'answers_week': return w.answers;
    case 'active_days_week': return w.activeDays;
    case 'accuracy_pct': return w.answeredForAccuracy >= MIN_ANSWERS_FOR_ACCURACY ? w.accuracyPct : null;
    default: return g.current;
  }
}
export function goalRatio(value: number | null, target: number): number {
  if (value === null || target <= 0) return 0;
  return Math.max(0, Math.min(1, value / target));
}
export function validateGoal(title: string, target: number, due: string): 'title' | 'target' | 'due' | null {
  if (title.trim().length < 2) return 'title';
  if (!Number.isFinite(target) || target <= 0) return 'target';
  if (due.trim() !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(due.trim())) return 'due';
  return null;
}

export async function weekSnapshot(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<WeekSnapshot> {
  const w = await loadWindow(db, userId, now - 7 * 86400000, now + 1);
  return { minutes: Math.round(w.studySec / 60), answers: w.answered, activeDays: w.activeDays.length, accuracyPct: accuracy(w.correct, w.answered), answeredForAccuracy: w.answered };
}

type GoalRow = { id: string; title: string; metric: GoalMetric; target: number; current: number; due_date: string | null; status: Goal['status'] };
export async function listGoals(db: SQLiteDatabase): Promise<Goal[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<GoalRow>("SELECT id, title, metric, target, current, due_date, status FROM f_goals WHERE user_id = ? AND status != 'archived' ORDER BY status, created_at DESC", [userId]);
  const ms = await db.getAllAsync<{ id: string; goal_id: string; title: string; due_date: string | null; done_at: number | null }>('SELECT id, goal_id, title, due_date, done_at FROM f_milestones WHERE user_id = ? ORDER BY created_at', [userId]);
  return rows.map((r) => ({ id: r.id, title: r.title, metric: r.metric, target: r.target, current: r.current, dueDate: r.due_date, status: r.status,
    milestones: ms.filter((m) => m.goal_id === r.id).map((m) => ({ id: m.id, goalId: m.goal_id, title: m.title, dueDate: m.due_date, doneAt: m.done_at })) }));
}

export async function createGoal(db: SQLiteDatabase, g: { title: string; metric: GoalMetric; target: number; dueDate: string }, now = Date.now()): Promise<string> {
  const userId = await requireUser(db);
  const id = newId('fgl');
  await db.runAsync('INSERT INTO f_goals (id, user_id, title, metric, target, current, due_date, status, created_at, updated_at) VALUES (?,?,?,?,?,0,?,?,?,?)',
    [id, userId, g.title.trim(), g.metric, g.target, g.dueDate.trim() || null, 'active', now, now]);
  await enqueueChange(db, 'f_goals', id, 'upsert', { id, title: g.title.trim(), metric: g.metric, target: g.target, current: 0, due_date: g.dueDate.trim() || null, status: 'active', created_at: now, updated_at: now }).catch(() => undefined);
  return id;
}
export async function setGoalStatus(db: SQLiteDatabase, id: string, status: Goal['status'], now = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('UPDATE f_goals SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?', [status, now, id, userId]);
}
export async function setGoalCurrent(db: SQLiteDatabase, id: string, current: number, now = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('UPDATE f_goals SET current = ?, updated_at = ? WHERE id = ? AND user_id = ?', [current, now, id, userId]);
}
export async function addMilestone(db: SQLiteDatabase, goalId: string, title: string, dueDate: string, now = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('INSERT INTO f_milestones (id, goal_id, user_id, title, due_date, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [newId('fms'), goalId, userId, title.trim(), dueDate.trim() || null, now, now]);
}
export async function toggleMilestone(db: SQLiteDatabase, id: string, done: boolean, now = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('UPDATE f_milestones SET done_at = ?, updated_at = ? WHERE id = ? AND user_id = ?', [done ? now : null, now, id, userId]);
}
