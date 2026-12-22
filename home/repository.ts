import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { todayLocal } from '../onboarding/repository';
import type { PlanKind } from '../plan/generatePlan';

export type TaskItem = {
  id: string;
  kind: PlanKind;
  subjectName: string | null;
  durationMin: number;
  done: boolean;
};

export type HomeData = {
  name: string;
  hasPlan: boolean;
  examName: string | null;
  isExample: boolean;
  daysLeft: number | null;
  tasks: TaskItem[];
  streak: number;
};

// ---------- Dates ----------
function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

// Série = jours consécutifs avec au moins une tâche terminée.
// Un jour de repos prévu au plan ne casse pas la série.
// Aujourd'hui ne casse pas la série tant qu'il n'est pas fini.
export function computeStreak(
  done: Set<string>,
  rest: Set<string>,
  today: string,
): number {
  let streak = 0;
  let cursor = today;
  for (let i = 0; i < 400; i += 1) {
    if (done.has(cursor)) streak += 1;
    else if (!rest.has(cursor) && cursor !== today) break;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

type GoalRow = { target_date: string; name_i18n: string; code: string };
type TaskRow = {
  id: string;
  kind: string;
  duration_min: number | null;
  status: string;
  name_i18n: string | null;
};
type DayRow = { planned_date: string };

const EMPTY: HomeData = {
  name: '',
  hasPlan: false,
  examName: null,
  isExample: false,
  daysLeft: null,
  tasks: [],
  streak: 0,
};

export async function loadHome(db: SQLiteDatabase, lang: Lang): Promise<HomeData> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return EMPTY;

  const today = todayLocal();

  const user = await db.getFirstAsync<{ display_name: string }>(
    'SELECT display_name FROM users WHERE id = ?',
    [userId],
  );

  const goal = await db.getFirstAsync<GoalRow>(
    `SELECT g.target_date AS target_date, e.name_i18n AS name_i18n, e.code AS code
     FROM user_goals g JOIN exams e ON e.id = g.exam_id
     WHERE g.user_id = ? AND g.status = 'active'
     ORDER BY g.created_at DESC LIMIT 1`,
    [userId],
  );

  const plan = await db.getFirstAsync<{ id: string }>(
    `SELECT p.id AS id FROM study_plans p JOIN user_goals g ON g.id = p.goal_id
     WHERE p.user_id = ? AND g.status = 'active'
     ORDER BY p.generated_at DESC LIMIT 1`,
    [userId],
  );

  const base: HomeData = {
    ...EMPTY,
    name: user?.display_name ?? '',
    examName: goal ? localized(goal.name_i18n, lang) : null,
    isExample: goal ? goal.code.startsWith('DEMO-') : false,
    daysLeft: goal ? Math.max(0, daysBetween(today, goal.target_date)) : null,
  };
  if (!plan) return base;

  const rows = await db.getAllAsync<TaskRow>(
    `SELECT i.id AS id, i.kind AS kind, i.duration_min AS duration_min, i.status AS status,
            s.name_i18n AS name_i18n
     FROM study_plan_items i LEFT JOIN subjects s ON s.id = i.ref_id
     WHERE i.plan_id = ? AND i.planned_date = ?
     ORDER BY i.rowid`,
    [plan.id, today],
  );

  const doneRows = await db.getAllAsync<DayRow>(
    `SELECT DISTINCT i.planned_date AS planned_date
     FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id
     WHERE p.user_id = ? AND i.status = 'done' AND i.kind <> 'rest'`,
    [userId],
  );
  const restRows = await db.getAllAsync<DayRow>(
    `SELECT DISTINCT i.planned_date AS planned_date
     FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id
     WHERE p.user_id = ? AND i.kind = 'rest'`,
    [userId],
  );

  return {
    ...base,
    hasPlan: true,
    tasks: rows.map((r) => ({
      id: r.id,
      kind: r.kind as PlanKind,
      subjectName: r.name_i18n ? localized(r.name_i18n, lang) : null,
      durationMin: r.duration_min ?? 0,
      done: r.status === 'done',
    })),
    streak: computeStreak(
      new Set(doneRows.map((r) => r.planned_date)),
      new Set(restRows.map((r) => r.planned_date)),
      today,
    ),
  };
}

export async function setTaskDone(
  db: SQLiteDatabase,
  itemId: string,
  done: boolean,
): Promise<void> {
  await db.runAsync('UPDATE study_plan_items SET status = ?, done_at = ? WHERE id = ?', [
    done ? 'done' : 'todo',
    done ? Date.now() : null,
    itemId,
  ]);
    }
