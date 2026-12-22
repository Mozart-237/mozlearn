// Lot c2 : accès base du parcours adaptatif (fonctions async prenant la base).
import type { SQLiteDatabase } from 'expo-sqlite';
import { enqueueChange } from '../../sync/queue';
import { localized } from '../../db/helpers';
import type { Lang } from '../../i18n/lang';
import { buildSpecialTasks, type Memo, type PlanRow, type SpecialKind, type TopicStat } from './logic';

export type Goal = { id: string; exam_id: string; target_date: string | null; daily_minutes: number };

export async function loadGoal(db: SQLiteDatabase, userId: string): Promise<Goal | null> {
  return db.getFirstAsync<Goal>(`SELECT id, exam_id, target_date, daily_minutes FROM user_goals WHERE user_id = ? AND status = 'active' ORDER BY updated_at DESC, created_at DESC LIMIT 1`, [userId]);
}

export async function loadTopicStats(db: SQLiteDatabase, userId: string, lang: Lang): Promise<TopicStat[]> {
  const rows = await db.getAllAsync<{ topic_id: string; name_i18n: string; attempts: number; correct: number; mastery: number; next_review_at: number | null }>(
    `SELECT s.topic_id, t.name_i18n, s.attempts, s.correct, s.mastery, s.next_review_at FROM topic_stats s JOIN topics t ON t.id = s.topic_id WHERE s.user_id = ?`, [userId]);
  return rows.map((r) => ({ topicId: r.topic_id, name: localized(r.name_i18n, lang), attempts: r.attempts, correct: r.correct, mastery: r.mastery, nextReviewAt: r.next_review_at }));
}

export async function loadPlanItems(db: SQLiteDatabase, userId: string, from: string, to: string): Promise<PlanRow[]> {
  return db.getAllAsync<PlanRow>(
    `SELECT i.id, i.planned_date, i.kind, i.duration_min, i.status FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id
     WHERE p.user_id = ? AND i.planned_date >= ? AND i.planned_date <= ? ORDER BY i.planned_date, i.id`, [userId, from, to]);
}

/** Tous les éléments non terminés avant `today` + ceux à venir (pour replanifier). */
export async function loadReplanItems(db: SQLiteDatabase, userId: string, today: string): Promise<PlanRow[]> {
  return db.getAllAsync<PlanRow>(
    `SELECT i.id, i.planned_date, i.kind, i.duration_min, i.status FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id
     WHERE p.user_id = ? AND (i.planned_date >= ? OR i.status = 'todo')`, [userId, today]);
}

export async function applyMoves(db: SQLiteDatabase, moves: { id: string; to: string }[]): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const m of moves) {
      await db.runAsync('UPDATE study_plan_items SET planned_date = ? WHERE id = ?', [m.to, m.id]);
      const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM study_plan_items WHERE id = ?', [m.id]);
      if (row) await enqueueChange(db, 'study_plan_items', m.id, 'upsert', row, now);
    }
  });
}

export async function countNotebookDue(db: SQLiteDatabase, userId: string, now: number): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM error_notebook WHERE user_id = ? AND mastered = 0 AND due_at <= ?', [userId, now]);
  return r?.n ?? 0;
}

export async function loadFormulas(db: SQLiteDatabase, topicIds: string[], lang: Lang, names: Map<string, string>): Promise<{ topic: string; text: string }[]> {
  const out: { topic: string; text: string }[] = [];
  for (const id of topicIds) {
    const r = await db.getFirstAsync<{ formulas_i18n: string | null }>('SELECT formulas_i18n FROM topics WHERE id = ?', [id]);
    if (r?.formulas_i18n) out.push({ topic: names.get(id) ?? id, text: localized(r.formulas_i18n, lang) });
  }
  return out;
}

// ---------- Mémos ----------
export async function listMemos(db: SQLiteDatabase, userId: string): Promise<(Memo & { note: string | null })[]> {
  return db.getAllAsync(`SELECT id, title, formula, note, pinned FROM c2_memos WHERE user_id = ? ORDER BY pinned DESC, title COLLATE NOCASE`, [userId]);
}
export async function saveMemo(db: SQLiteDatabase, userId: string, m: { id?: string | null; title: string; formula: string; note?: string | null }): Promise<string> {
  const now = Date.now();
  const id = m.id ?? `c2m_${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO c2_memos (id, user_id, title, formula, note, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, formula = excluded.formula, note = excluded.note, updated_at = excluded.updated_at WHERE c2_memos.user_id = excluded.user_id`,
      [id, userId, m.title.trim(), m.formula.trim(), m.note?.trim() || null, now, now]);
    const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_memos WHERE id = ?', [id]);
    if (row) await enqueueChange(db, 'c2_memos', id, 'upsert', row, now);
  });
  return id;
}
export async function setMemoPinned(db: SQLiteDatabase, userId: string, id: string, pinned: boolean): Promise<void> {
  const now = Date.now();
  await db.runAsync('UPDATE c2_memos SET pinned = ?, updated_at = ? WHERE id = ? AND user_id = ?', [pinned ? 1 : 0, now, id, userId]);
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_memos WHERE id = ?', [id]);
  if (row) await enqueueChange(db, 'c2_memos', id, 'upsert', row, now);
}
export async function deleteMemo(db: SQLiteDatabase, userId: string, id: string): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM c2_memos WHERE id = ? AND user_id = ?', [id, userId]);
    await enqueueChange(db, 'c2_memos', id, 'delete', null, now);
  });
}

// ---------- Parcours spéciaux ----------
export type SpecialTask = { id: string; plan: string; tpl_key: string; due_date: string; done: number; position: number };
export async function startSpecial(db: SQLiteDatabase, userId: string, kind: SpecialKind, examDate: string | null, today: string): Promise<number> {
  const now = Date.now();
  const tasks = buildSpecialTasks(kind, examDate, today);
  await db.withTransactionAsync(async () => {
    for (const t of tasks) {
      const id = `c2s_${userId}_${kind}_${t.tpl_key}`;
      await db.runAsync(
        `INSERT INTO c2_special_tasks (id, user_id, plan, tpl_key, due_date, done, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
         ON CONFLICT(user_id, plan, tpl_key) DO UPDATE SET due_date = excluded.due_date, position = excluded.position, updated_at = excluded.updated_at`,
        [id, userId, kind, t.tpl_key, t.due_date, t.position, now, now]);
      const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_special_tasks WHERE id = ?', [id]);
      if (row) await enqueueChange(db, 'c2_special_tasks', id, 'upsert', row, now);
    }
  });
  return tasks.length;
}
export async function loadSpecial(db: SQLiteDatabase, userId: string): Promise<SpecialTask[]> {
  return db.getAllAsync<SpecialTask>('SELECT id, plan, tpl_key, due_date, done, position FROM c2_special_tasks WHERE user_id = ? ORDER BY plan, position', [userId]);
}
export async function setSpecialDone(db: SQLiteDatabase, userId: string, id: string, done: boolean): Promise<void> {
  const now = Date.now();
  await db.runAsync('UPDATE c2_special_tasks SET done = ?, updated_at = ? WHERE id = ? AND user_id = ?', [done ? 1 : 0, now, id, userId]);
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_special_tasks WHERE id = ?', [id]);
  if (row) await enqueueChange(db, 'c2_special_tasks', id, 'upsert', row, now);
}
export async function stopSpecial(db: SQLiteDatabase, userId: string, kind: SpecialKind): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM c2_special_tasks WHERE user_id = ? AND plan = ?', [userId, kind]);
    await db.runAsync('DELETE FROM c2_special_tasks WHERE user_id = ? AND plan = ?', [userId, kind]);
    for (const r of rows) await enqueueChange(db, 'c2_special_tasks', r.id, 'delete', null, now);
  });
}
