import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { newId } from '../../db/helpers';
import { listPapers } from '../../db/repositories';
import { getSetting, setSetting } from '../../db/settings';
import { generatePlan, type PlanKind, type PlanSubject } from '../plan/generatePlan';

const pad = (value: number) => String(value).padStart(2, '0');
const MAX_DAYS = 800;

export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addMonthsLocal(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isValidExamDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const check = new Date(target);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return false;
  }
  const [ty, tm, td] = todayLocal().split('-').map(Number);
  const days = Math.round((target - Date.UTC(ty, tm - 1, td)) / 86400000);
  return days >= 1 && days <= MAX_DAYS;
}

function initialMastery(ratio: number | null): number {
  if (ratio === null) return 0.3;
  return Math.min(0.8, Math.max(0.1, 0.15 + 0.6 * ratio));
}

export type OnboardingInput = {
  lang: Lang;
  displayName: string;
  countryId: string;
  examId: string;
  examDate: string;
  dailyMinutes: number;
  diagnosticRatio: number | null;
};

export async function finishOnboarding(
  db: SQLiteDatabase,
  input: OnboardingInput,
): Promise<void> {
  const now = Date.now();
  const papers = await listPapers(db, input.examId, input.lang);

  const weights = new Map<string, number>();
  for (const paper of papers) {
    if (!paper.subjectId) continue;
    weights.set(paper.subjectId, (weights.get(paper.subjectId) ?? 0) + paper.coefficient);
  }
  const mastery = initialMastery(input.diagnosticRatio);
  const subjects: PlanSubject[] = [];
  weights.forEach((weight, subjectId) => subjects.push({ subjectId, weight, mastery }));

  const items = generatePlan({
    today: todayLocal(),
    examDate: input.examDate,
    dailyMinutes: input.dailyMinutes,
    subjects,
  });
  if (items.length === 0) throw new Error('empty_plan');

  const existingUser = await getSetting(db, 'current_user_id');
  const userId = existingUser ?? newId('u');
  const goalId = newId('goal');
  const planId = newId('plan');

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO users (id, display_name, country_id, lang, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         display_name = excluded.display_name,
         country_id = excluded.country_id,
         lang = excluded.lang,
         updated_at = excluded.updated_at`,
      [userId, input.displayName, input.countryId, input.lang, now, now],
    );

    await db.runAsync(
      "UPDATE user_goals SET status = 'paused', updated_at = ? WHERE user_id = ? AND status = 'active'",
      [now, userId],
    );

    await db.runAsync(
      `INSERT INTO user_goals (id, user_id, exam_id, target_date, daily_minutes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
      [goalId, userId, input.examId, input.examDate, input.dailyMinutes, now, now],
    );

    await db.runAsync(
      'INSERT INTO study_plans (id, user_id, goal_id, version, generated_at) VALUES (?, ?, ?, 1, ?)',
      [planId, userId, goalId, now],
    );

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      await db.runAsync(
        `INSERT INTO study_plan_items (id, plan_id, planned_date, kind, ref_id, duration_min, status)
         VALUES (?, ?, ?, ?, ?, ?, 'todo')`,
        [`${planId}_${i}`, planId, item.date, item.kind, item.subjectId, item.durationMin],
      );
    }

    await setSetting(db, 'current_user_id', userId);
    await setSetting(db, 'selected_country', input.countryId);
    await setSetting(db, 'selected_exam', input.examId);
    await setSetting(db, 'initial_mastery', String(mastery));
  });
}

export type PlanDay = {
  date: string;
  items: { kind: PlanKind; durationMin: number }[];
};

export type PlanPreview = {
  totalDays: number;
  mockCount: number;
  restDays: number;
  days: PlanDay[];
  isExample: boolean;
};

type ItemRow = { planned_date: string; kind: string; duration_min: number | null };

export async function loadPlanPreview(db: SQLiteDatabase): Promise<PlanPreview | null> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return null;

  const plan = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM study_plans WHERE user_id = ? ORDER BY generated_at DESC LIMIT 1',
    [userId],
  );
  if (!plan) return null;

  const rows = await db.getAllAsync<ItemRow>(
    'SELECT planned_date, kind, duration_min FROM study_plan_items WHERE plan_id = ? ORDER BY planned_date, rowid',
    [plan.id],
  );

  const days: PlanDay[] = [];
  let mockCount = 0;
  let restDays = 0;
  for (const row of rows) {
    if (row.kind === 'mock') mockCount += 1;
    if (row.kind === 'rest') restDays += 1;
    let day = days[days.length - 1];
    if (!day || day.date !== row.planned_date) {
      day = { date: row.planned_date, items: [] };
      days.push(day);
    }
    day.items.push({ kind: row.kind as PlanKind, durationMin: row.duration_min ?? 0 });
  }

  const exam = await db.getFirstAsync<{ code: string }>(
    `SELECT e.code AS code FROM user_goals g JOIN exams e ON e.id = g.exam_id
     WHERE g.user_id = ? AND g.status = 'active' ORDER BY g.created_at DESC LIMIT 1`,
    [userId],
  );

  return {
    totalDays: days.length,
    mockCount,
    restDays,
    days,
    isExample: exam?.code.startsWith('DEMO-') ?? false,
  };
}

export async function loadDisplayName(db: SQLiteDatabase): Promise<string> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return '';
  const row = await db.getFirstAsync<{ display_name: string }>(
    'SELECT display_name FROM users WHERE id = ?',
    [userId],
  );
  return row?.display_name ?? '';
  }
