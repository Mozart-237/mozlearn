import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { dayKey } from '../notify/logic';
import { isLateHour, lowMoodStreak, moodAverage, screenLevel, type HelpResource, type Load, type ScreenKey, type Sleep } from './logic';

export async function addMood(db: SQLiteDatabase, userId: string, mood: number, stress: number | null, note: string, now = Date.now()): Promise<boolean> {
  if (!Number.isInteger(mood) || mood < 1 || mood > 5) return false;
  const st = stress != null && Number.isInteger(stress) && stress >= 1 && stress <= 5 ? stress : null;
  await db.runAsync('INSERT INTO j_moods (id, user_id, day, mood, stress, note, created_at) VALUES (?,?,?,?,?,?,?)', [newId('jm'), userId, dayKey(now), mood, st, note.trim().slice(0, 500) || null, now]);
  return true;
}
export async function recentMoods(db: SQLiteDatabase, userId: string, limit = 14) {
  return db.getAllAsync<{ id: string; day: string; mood: number; stress: number | null; note: string | null; created_at: number }>('SELECT id, day, mood, stress, note, created_at FROM j_moods WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
}
export async function moodSummary(db: SQLiteDatabase, userId: string) {
  const rows = await recentMoods(db, userId, 7); const list = rows.map((r) => r.mood);
  return { count: rows.length, average: moodAverage(list), lowStreak: lowMoodStreak(list) };
}
export async function logSleep(db: SQLiteDatabase, userId: string, hours: number, now = Date.now()): Promise<boolean> {
  if (!Number.isFinite(hours) || hours < 0 || hours > 24) return false;
  await db.runAsync('INSERT INTO j_sleep (id, user_id, day, hours, created_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id, day) DO UPDATE SET hours = excluded.hours', [newId('js'), userId, dayKey(now), Math.round(hours * 10) / 10, now]);
  return true;
}
export async function sleepSummary(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<Sleep> {
  const since = dayKey(now - 7 * 86400000);
  const r = await db.getFirstAsync<{ a: number | null; n: number }>('SELECT AVG(hours) AS a, COUNT(*) AS n FROM j_sleep WHERE user_id = ? AND day >= ?', [userId, since]);
  return { avgHours: r && r.n > 0 && r.a != null ? Math.round(r.a * 10) / 10 : null, nights: r?.n ?? 0 };
}
export async function saveToolSession(db: SQLiteDatabase, userId: string, tool: 'breathing' | 'pause', seconds: number, completed: boolean, now = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO j_tool_sessions (id, user_id, tool, seconds, completed, created_at) VALUES (?,?,?,?,?,?)', [newId('jt'), userId, tool, Math.max(0, Math.round(seconds)), completed ? 1 : 0, now]);
}
export async function toolCount(db: SQLiteDatabase, userId: string): Promise<number> {
  return (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM j_tool_sessions WHERE user_id = ?', [userId]))?.n ?? 0;
}
export async function getLimits(db: SQLiteDatabase, userId: string): Promise<{ dailyLimitMin: number | null; breakEveryMin: number }> {
  const r = await db.getFirstAsync<{ daily_limit_min: number | null; break_every_min: number }>('SELECT daily_limit_min, break_every_min FROM j_wellbeing_settings WHERE user_id = ?', [userId]);
  return { dailyLimitMin: r?.daily_limit_min ?? null, breakEveryMin: r?.break_every_min ?? 50 };
}
export async function setLimits(db: SQLiteDatabase, userId: string, dailyLimitMin: number | null, breakEveryMin: number): Promise<void> {
  const lim = dailyLimitMin != null && dailyLimitMin > 0 ? Math.min(1440, Math.round(dailyLimitMin)) : null;
  const br = Math.max(10, Math.min(180, Math.round(breakEveryMin || 50)));
  await db.runAsync('INSERT INTO j_wellbeing_settings (user_id, daily_limit_min, break_every_min) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET daily_limit_min = excluded.daily_limit_min, break_every_min = excluded.break_every_min', [userId, lim, br]);
}
/** Charge d'étude réelle : durées des tentatives terminées (7 jours) et objectifs quotidiens des objectifs actifs. */
export async function loadLoad(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<Load> {
  const week = now - 7 * 86400000; const d = new Date(now); const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const rows = await db.getAllAsync<{ started_at: number; duration_sec: number | null }>('SELECT started_at, duration_sec FROM attempts WHERE user_id = ? AND started_at >= ?', [userId, week]);
  let total = 0; let late = 0; let today = 0;
  for (const r of rows) {
    const m = (r.duration_sec ?? 0) / 60; total += m; if (r.started_at >= start) today += m;
    if (isLateHour(new Date(r.started_at).getHours())) late += 1;
  }
  const g = await db.getFirstAsync<{ s: number | null }>("SELECT SUM(daily_minutes) AS s FROM user_goals WHERE user_id = ? AND status = 'active'", [userId]);
  const lim = await getLimits(db, userId);
  return { studyMinutes7d: Math.round(total), goalMinutes7d: g?.s ? g.s * 7 : null, lateSessions7d: late, studyMinutesToday: Math.round(today), dailyLimitMin: lim.dailyLimitMin };
}
export async function saveScreening(db: SQLiteDatabase, userId: string, answers: Partial<Record<ScreenKey, boolean>>, now = Date.now()) {
  const r = screenLevel(answers);
  await db.runAsync('INSERT INTO j_screenings (id, user_id, level, signals, created_at) VALUES (?,?,?,?,?)', [newId('jsc'), userId, r.level, r.signals, now]);
  return r;
}
/** Ressources d'aide : celles de la configuration pour le pays de la personne (ou sans pays) et ses contacts de confiance. Vide par défaut. */
export async function listHelp(db: SQLiteDatabase, userId: string, countryId: string | null): Promise<HelpResource[]> {
  const rows = await db.getAllAsync<{ id: string; country_id: string | null; label: string; contact: string | null; url: string | null; verified: number; source: 'config' | 'user' }>(
    "SELECT * FROM j_help_resources WHERE (source = 'user' AND user_id = ?) OR (source = 'config' AND (country_id IS NULL OR country_id = ?)) ORDER BY source DESC, label", [userId, countryId]);
  return rows.map((r) => ({ id: r.id, countryId: r.country_id, label: r.label, contact: r.contact, url: r.url, verified: r.verified === 1, source: r.source }));
}
export async function loadHelpConfig(db: SQLiteDatabase, list: HelpResource[], now = Date.now()): Promise<number> {
  for (const r of list) await db.runAsync("INSERT INTO j_help_resources (id, user_id, country_id, label, contact, url, source, verified, created_at) VALUES (?,NULL,?,?,?,?,'config',?,?) ON CONFLICT(id) DO UPDATE SET label = excluded.label, contact = excluded.contact, url = excluded.url, country_id = excluded.country_id, verified = excluded.verified", [`cfg_${r.id}`, r.countryId, r.label, r.contact, r.url, r.verified ? 1 : 0, now]);
  return list.length;
}
export async function addTrustedContact(db: SQLiteDatabase, userId: string, label: string, contact: string, now = Date.now()): Promise<boolean> {
  if (!label.trim()) return false;
  await db.runAsync("INSERT INTO j_help_resources (id, user_id, label, contact, source, verified, created_at) VALUES (?,?,?,?,'user',0,?)", [newId('jh'), userId, label.trim().slice(0, 80), contact.trim().slice(0, 80) || null, now]);
  return true;
}
export async function removeHelp(db: SQLiteDatabase, userId: string, id: string): Promise<void> {
  await db.runAsync("DELETE FROM j_help_resources WHERE id = ? AND user_id = ? AND source = 'user'", [id, userId]);
}
