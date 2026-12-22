// Lot c2 : XP, séries, badges et défis calculés depuis l'activité locale (idempotent : identifiants d'événements déterministes).
import type { SQLiteDatabase } from 'expo-sqlite';
import { enqueueChange } from '../../sync/queue';
import { addDays, mondayOf } from '../adaptive/logic';
import { BADGES, CHALLENGES, XP, challengeState, computeStreak, levelFromXp, newBadges, type Stats, type WeekStats } from './logic';

export function localDay(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const dayStartMs = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

async function award(db: SQLiteDatabase, userId: string, id: string, kind: string, points: number, ref: string, at: number): Promise<void> {
  if (points <= 0) return;
  await db.runAsync('INSERT OR IGNORE INTO xp_events (id, user_id, kind, points, ref, created_at) VALUES (?, ?, ?, ?, ?, ?)', [id, userId, kind, points, ref, at]);
}

/** Crédite les XP des actions déjà faites (plan, séries d'exercices, leçons, méthodes, défis). Sans doublon. */
export async function syncXp(db: SQLiteDatabase, userId: string): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    const plan = await db.getAllAsync<{ id: string; kind: string; done_at: number | null }>(
      `SELECT i.id, i.kind, i.done_at FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id WHERE p.user_id = ? AND i.status = 'done'`, [userId]);
    for (const r of plan) await award(db, userId, `c2xp_plan_${r.id}`, 'plan', XP.plan[r.kind] ?? 10, r.id, r.done_at ?? now);
    const att = await db.getAllAsync<{ id: string; finished_at: number | null }>(`SELECT id, finished_at FROM attempts WHERE user_id = ? AND status = 'submitted'`, [userId]);
    for (const r of att) await award(db, userId, `c2xp_att_${r.id}`, 'attempt', XP.attempt, r.id, r.finished_at ?? now);
    const les = await db.getAllAsync<{ lesson_id: string; completed_at: number | null }>(`SELECT lesson_id, completed_at FROM lesson_progress WHERE user_id = ? AND status = 'completed'`, [userId]);
    for (const r of les) await award(db, userId, `c2xp_les_${userId}_${r.lesson_id}`, 'lesson', XP.lesson, r.lesson_id, r.completed_at ?? now);
    const met = await db.getAllAsync<{ id: string; done_at: number }>('SELECT id, done_at FROM c2_method_done WHERE user_id = ?', [userId]);
    for (const r of met) await award(db, userId, `c2xp_met_${r.id}`, 'method', XP.method, r.id, r.done_at);
    const ch = await db.getAllAsync<{ id: string; claimed_at: number }>('SELECT id, claimed_at FROM c2_challenges WHERE user_id = ? AND claimed_at IS NOT NULL', [userId]);
    for (const r of ch) await award(db, userId, `c2xp_chal_${r.id}`, 'challenge', XP.challenge, r.id, r.claimed_at);
  });
}

async function activeDays(db: SQLiteDatabase, userId: string): Promise<Set<string>> {
  const ts: number[] = [];
  const add = (rows: { t: number | null }[]) => rows.forEach((r) => { if (r.t) ts.push(r.t); });
  add(await db.getAllAsync(`SELECT i.done_at AS t FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id WHERE p.user_id = ? AND i.status = 'done'`, [userId]));
  add(await db.getAllAsync(`SELECT finished_at AS t FROM attempts WHERE user_id = ? AND status = 'submitted'`, [userId]));
  add(await db.getAllAsync(`SELECT completed_at AS t FROM lesson_progress WHERE user_id = ? AND status = 'completed'`, [userId]));
  add(await db.getAllAsync('SELECT done_at AS t FROM c2_method_done WHERE user_id = ?', [userId]));
  return new Set(ts.map(localDay));
}

const count = async (db: SQLiteDatabase, sql: string, p: unknown[]) => Number(((await db.getFirstAsync<{ n: number }>(sql, p as never[])) ?? { n: 0 }).n);

export async function loadStats(db: SQLiteDatabase, userId: string, today: string): Promise<{ stats: Stats; current: number; best: number }> {
  const xp = await count(db, 'SELECT COALESCE(SUM(points), 0) AS n FROM xp_events WHERE user_id = ?', [userId]);
  const { current, best } = computeStreak(await activeDays(db, userId), today);
  const stats: Stats = {
    xp, level: levelFromXp(xp).level, bestStreak: best,
    planDone: await count(db, `SELECT COUNT(*) AS n FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id WHERE p.user_id = ? AND i.status = 'done'`, [userId]),
    attempts: await count(db, `SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND status = 'submitted'`, [userId]),
    lessons: await count(db, `SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND status = 'completed'`, [userId]),
    mastered: await count(db, 'SELECT COUNT(*) AS n FROM error_notebook WHERE user_id = ? AND mastered = 1', [userId]),
    methodsRead: await count(db, 'SELECT COUNT(*) AS n FROM c2_method_done WHERE user_id = ?', [userId]),
    challengesDone: await count(db, 'SELECT COUNT(*) AS n FROM c2_challenges WHERE user_id = ? AND claimed_at IS NOT NULL', [userId]),
    events: await count(db, 'SELECT COUNT(*) AS n FROM xp_events WHERE user_id = ?', [userId]),
  };
  return { stats, current, best };
}

export type GamifyProfile = {
  xp: number; level: ReturnType<typeof levelFromXp>; current: number; best: number;
  earned: { code: string; at: number }[]; fresh: string[]; weekXp: number; lastWeekXp: number; stats: Stats;
};

/** Synchronise XP, série et badges, et renvoie le profil. `fresh` = badges obtenus à l'instant (pour les confettis). */
export async function loadProfile(db: SQLiteDatabase, userId: string, today: string): Promise<GamifyProfile> {
  await syncXp(db, userId);
  const { stats, current, best } = await loadStats(db, userId, today);
  const now = Date.now();
  const have = await db.getAllAsync<{ code: string; earned_at: number }>(
    `SELECT b.code, u.earned_at FROM user_badges u JOIN badges b ON b.id = u.badge_id WHERE u.user_id = ? AND b.code LIKE 'c2_%'`, [userId]);
  const earnedSet = new Set(have.map((h) => h.code.replace(/^c2_/, '')));
  const fresh = newBadges(stats, earnedSet);
  await db.withTransactionAsync(async () => {
    for (const code of fresh) {
      await db.runAsync('INSERT OR IGNORE INTO user_badges (user_id, badge_id, earned_at) VALUES (?, ?, ?)', [userId, `c2_badge_${code}`, now]);
      await enqueueChange(db, 'user_badges', `${userId}:c2_badge_${code}`, 'upsert', { user_id: userId, badge_id: `c2_badge_${code}`, earned_at: now }, now);
    }
    await db.runAsync(
      `INSERT INTO user_streaks (user_id, current, best, last_day) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET current = excluded.current, best = MAX(user_streaks.best, excluded.best), last_day = COALESCE(excluded.last_day, user_streaks.last_day)`,
      [userId, current, best, current > 0 ? today : null]);
  });
  const w0 = dayStartMs(mondayOf(today)), w1 = dayStartMs(addDays(mondayOf(today), 7)), wp = dayStartMs(addDays(mondayOf(today), -7));
  const weekXp = await count(db, 'SELECT COALESCE(SUM(points), 0) AS n FROM xp_events WHERE user_id = ? AND created_at >= ? AND created_at < ?', [userId, w0, w1]);
  const lastWeekXp = await count(db, 'SELECT COALESCE(SUM(points), 0) AS n FROM xp_events WHERE user_id = ? AND created_at >= ? AND created_at < ?', [userId, wp, w0]);
  const earned = [...have.map((h) => ({ code: h.code.replace(/^c2_/, ''), at: h.earned_at })), ...fresh.map((code) => ({ code, at: now }))];
  return { xp: stats.xp, level: levelFromXp(stats.xp), current, best, earned, fresh, weekXp, lastWeekXp, stats: { ...stats, events: stats.events } };
}

export async function loadWeekStats(db: SQLiteDatabase, userId: string, weekStart: string): Promise<WeekStats> {
  const a = dayStartMs(weekStart), b = dayStartMs(addDays(weekStart, 7));
  const planDone = await count(db, `SELECT COUNT(*) AS n FROM study_plan_items i JOIN study_plans p ON p.id = i.plan_id WHERE p.user_id = ? AND i.status = 'done' AND i.done_at >= ? AND i.done_at < ?`, [userId, a, b]);
  const attempts = await count(db, `SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND status = 'submitted' AND finished_at >= ? AND finished_at < ?`, [userId, a, b]);
  const methods = await count(db, 'SELECT COUNT(*) AS n FROM c2_method_done WHERE user_id = ? AND done_at >= ? AND done_at < ?', [userId, a, b]);
  const days = [...(await activeDays(db, userId))].filter((d) => d >= weekStart && d < addDays(weekStart, 7)).length;
  return { planDone, attempts, activeDays: days, methods };
}

export type ChallengeRow = { tpl: string; target: number; value: number; ratio: number; done: boolean; accepted: boolean; claimed: boolean; id: string | null };
export async function loadChallenges(db: SQLiteDatabase, userId: string, today: string): Promise<ChallengeRow[]> {
  const ws = mondayOf(today);
  const w = await loadWeekStats(db, userId, ws);
  const rows = await db.getAllAsync<{ id: string; tpl: string; claimed_at: number | null }>('SELECT id, tpl, claimed_at FROM c2_challenges WHERE user_id = ? AND week_start = ?', [userId, ws]);
  return CHALLENGES.map((c) => {
    const s = challengeState(c.tpl, w);
    const r = rows.find((x) => x.tpl === c.tpl);
    return { tpl: c.tpl, target: c.target, value: s.value, ratio: s.ratio, done: s.done, accepted: !!r, claimed: !!r?.claimed_at, id: r?.id ?? null };
  });
}
export async function acceptChallenge(db: SQLiteDatabase, userId: string, tpl: string, today: string): Promise<void> {
  const c = CHALLENGES.find((x) => x.tpl === tpl);
  if (!c) return;
  const ws = mondayOf(today), now = Date.now(), id = `c2c_${userId}_${tpl}_${ws}`;
  await db.runAsync(
    `INSERT OR IGNORE INTO c2_challenges (id, user_id, tpl, week_start, target, claimed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
    [id, userId, tpl, ws, c.target, now, now]);
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_challenges WHERE id = ?', [id]);
  if (row) await enqueueChange(db, 'c2_challenges', id, 'upsert', row, now);
}
/** Valide un défi accepté et atteint ; renvoie vrai si les XP viennent d'être gagnés. */
export async function claimChallenge(db: SQLiteDatabase, userId: string, tpl: string, today: string): Promise<boolean> {
  const rows = await loadChallenges(db, userId, today);
  const c = rows.find((r) => r.tpl === tpl);
  if (!c || !c.id || !c.done || c.claimed) return false;
  const now = Date.now();
  await db.runAsync('UPDATE c2_challenges SET claimed_at = ?, updated_at = ? WHERE id = ? AND user_id = ?', [now, now, c.id, userId]);
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_challenges WHERE id = ?', [c.id]);
  if (row) await enqueueChange(db, 'c2_challenges', c.id, 'upsert', row, now);
  return true;
}
export { BADGES };
