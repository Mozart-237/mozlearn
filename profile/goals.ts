import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { daysBetween } from '../home/repository';
import { buildPlanItems, insertGoalWithPlan, isValidExamDate, todayLocal } from '../onboarding/repository';

export type GoalItem = {
  id: string;
  examId: string;
  examName: string;
  isExample: boolean;
  targetDate: string;
  dailyMinutes: number;
  primary: boolean;
  daysLeft: number;
};

type Row = {
  id: string;
  exam_id: string;
  name_i18n: string;
  code: string;
  target_date: string;
  daily_minutes: number;
  status: string;
};

// Objectifs en cours ou visés (les objectifs terminés ne s'affichent pas)
export async function listGoals(db: SQLiteDatabase, lang: Lang): Promise<GoalItem[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<Row>(
    `SELECT g.id, g.exam_id, e.name_i18n, e.code, g.target_date, g.daily_minutes, g.status
     FROM user_goals g JOIN exams e ON e.id = g.exam_id
     WHERE g.user_id = ? AND g.status IN ('active','paused')
     ORDER BY (g.status = 'active') DESC, g.target_date`,
    [userId],
  );
  const today = todayLocal();
  return rows.map((r) => ({
    id: r.id,
    examId: r.exam_id,
    examName: localized(r.name_i18n, lang),
    isExample: r.code.startsWith('DEMO-'),
    targetDate: r.target_date,
    dailyMinutes: r.daily_minutes,
    primary: r.status === 'active',
    daysLeft: Math.max(0, daysBetween(today, r.target_date)),
  }));
}

async function enqueueGoal(db: SQLiteDatabase, goalId: string, now: number) {
  const record = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM user_goals WHERE id = ?',
    [goalId],
  );
  if (record) await enqueueChange(db, 'user_goals', goalId, 'upsert', record, now);
}

export type AddGoalInput = {
  lang: Lang;
  examId: string;
  examDate: string;
  dailyMinutes: number;
  primary: boolean;
};

export async function addGoal(db: SQLiteDatabase, input: AddGoalInput): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) throw new Error('no_user');
  if (!isValidExamDate(input.examDate)) throw new Error('bad_date');

  const dup = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM user_goals WHERE user_id = ? AND exam_id = ? AND status IN ('active','paused')`,
    [userId, input.examId],
  );
  if (dup) throw new Error('duplicate');

  const mastery = Number((await getSetting(db, 'initial_mastery')) ?? 0.3);
  const items = await buildPlanItems(db, {
    lang: input.lang,
    examId: input.examId,
    examDate: input.examDate,
    dailyMinutes: input.dailyMinutes,
    mastery: Number.isFinite(mastery) ? mastery : 0.3,
  });
  if (items.length === 0) throw new Error('empty_plan');

  const now = Date.now();
  await db.withTransactionAsync(async () => {
    const hadActive = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM user_goals WHERE user_id = ? AND status = 'active'",
      [userId],
    );
    const primary = input.primary || !hadActive;
    await insertGoalWithPlan(db, {
      userId,
      examId: input.examId,
      examDate: input.examDate,
      dailyMinutes: input.dailyMinutes,
      items,
      primary,
      now,
    });
    const all = await db.getAllAsync<{ id: string }>(
      "SELECT id FROM user_goals WHERE user_id = ? AND status IN ('active','paused')",
      [userId],
    );
    for (const g of all) await enqueueGoal(db, g.id, now);
  });
}

export async function setPrimaryGoal(db: SQLiteDatabase, goalId: string): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE user_goals SET status = 'paused', updated_at = ? WHERE user_id = ? AND status = 'active' AND id <> ?",
      [now, userId, goalId],
    );
    await db.runAsync(
      "UPDATE user_goals SET status = 'active', updated_at = ? WHERE id = ? AND user_id = ?",
      [now, goalId, userId],
    );
    const all = await db.getAllAsync<{ id: string }>(
      "SELECT id FROM user_goals WHERE user_id = ? AND status IN ('active','paused')",
      [userId],
    );
    for (const g of all) await enqueueGoal(db, g.id, now);
  });
}

// On ne supprime jamais le dernier objectif. Si c'était l'objectif en cours, le plus proche prend le relais.
export async function removeGoal(db: SQLiteDatabase, goalId: string): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) throw new Error('no_user');
  const live = await db.getAllAsync<{ id: string; status: string; target_date: string }>(
    "SELECT id, status, target_date FROM user_goals WHERE user_id = ? AND status IN ('active','paused') ORDER BY target_date",
    [userId],
  );
  if (live.length <= 1 || !live.some((g) => g.id === goalId)) throw new Error('cannot_remove');
  const removed = live.find((g) => g.id === goalId)!;
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM user_goals WHERE id = ? AND user_id = ?', [goalId, userId]);
    await enqueueChange(db, 'user_goals', goalId, 'delete', null, now);
    if (removed.status === 'active') {
      const next = live.find((g) => g.id !== goalId)!;
      await db.runAsync("UPDATE user_goals SET status = 'active', updated_at = ? WHERE id = ?", [now, next.id]);
      await enqueueGoal(db, next.id, now);
    }
  });
}
