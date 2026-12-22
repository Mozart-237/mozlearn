import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { DAY_MS, accuracy, dayKey, lastDays } from './stats';

export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const id = await getSetting(db, 'current_user_id');
  if (!id) throw new Error('no_user');
  return id;
}

export type Window = { answered: number; correct: number; studySec: number; activeDays: string[]; lessonsDone: number; cardsReviewed: number };

/** Activité de la personne sur [startMs, endMs[ ; tout vient de ses tables locales. */
export async function loadWindow(db: SQLiteDatabase, userId: string, startMs: number, endMs: number): Promise<Window> {
  const a = await db.getFirstAsync<{ n: number; c: number | null }>(
    `SELECT COUNT(*) n, SUM(CASE WHEN aa.is_correct = 1 THEN 1 ELSE 0 END) c FROM attempt_answers aa JOIN attempts t ON t.id = aa.attempt_id
     WHERE t.user_id = ? AND aa.is_correct IS NOT NULL AND COALESCE(aa.answered_at, t.started_at) >= ? AND COALESCE(aa.answered_at, t.started_at) < ?`, [userId, startMs, endMs]);
  const s = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(duration_sec) s FROM attempts WHERE user_id = ? AND started_at >= ? AND started_at < ?', [userId, startMs, endMs]);
  const p = await db.getFirstAsync<{ m: number | null }>('SELECT SUM(minutes) m FROM c3_pomodoro WHERE user_id = ? AND completed_at >= ? AND completed_at < ?', [userId, startMs, endMs]);
  const l = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) n FROM lesson_progress WHERE user_id = ? AND status = 'completed' AND completed_at >= ? AND completed_at < ?", [userId, startMs, endMs]);
  const f = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM flashcard_reviews WHERE user_id = ? AND last_reviewed_at >= ? AND last_reviewed_at < ?', [userId, startMs, endMs]);
  const days = await db.getAllAsync<{ d: string }>(
    `SELECT DISTINCT d FROM (
       SELECT date(started_at / 1000, 'unixepoch') d FROM attempts WHERE user_id = ?1 AND started_at >= ?2 AND started_at < ?3
       UNION SELECT date(completed_at / 1000, 'unixepoch') FROM c3_pomodoro WHERE user_id = ?1 AND completed_at >= ?2 AND completed_at < ?3
       UNION SELECT date(updated_at / 1000, 'unixepoch') FROM lesson_progress WHERE user_id = ?1 AND updated_at >= ?2 AND updated_at < ?3
       UNION SELECT date(last_reviewed_at / 1000, 'unixepoch') FROM flashcard_reviews WHERE user_id = ?1 AND last_reviewed_at >= ?2 AND last_reviewed_at < ?3
     ) ORDER BY d`, [userId, startMs, endMs]);
  return { answered: a?.n ?? 0, correct: a?.c ?? 0, studySec: (s?.s ?? 0) + (p?.m ?? 0) * 60, activeDays: days.map((r) => r.d), lessonsDone: l?.n ?? 0, cardsReviewed: f?.n ?? 0 };
}

export type Daily = { days: string[]; minutes: number[]; answered: number[]; accuracyPct: (number | null)[] };

export async function loadDaily(db: SQLiteDatabase, userId: string, endMs: number, n: number): Promise<Daily> {
  const days = lastDays(endMs, n);
  const start = Date.parse(`${days[0]}T00:00:00Z`);
  const end = Date.parse(`${days[days.length - 1]}T00:00:00Z`) + DAY_MS;
  const ans = await db.getAllAsync<{ d: string; n: number; c: number | null }>(
    `SELECT date(COALESCE(aa.answered_at, t.started_at) / 1000, 'unixepoch') d, COUNT(*) n, SUM(CASE WHEN aa.is_correct = 1 THEN 1 ELSE 0 END) c
     FROM attempt_answers aa JOIN attempts t ON t.id = aa.attempt_id WHERE t.user_id = ? AND aa.is_correct IS NOT NULL
     AND COALESCE(aa.answered_at, t.started_at) >= ? AND COALESCE(aa.answered_at, t.started_at) < ? GROUP BY d`, [userId, start, end]);
  const att = await db.getAllAsync<{ d: string; s: number | null }>(
    "SELECT date(started_at / 1000, 'unixepoch') d, SUM(duration_sec) s FROM attempts WHERE user_id = ? AND started_at >= ? AND started_at < ? GROUP BY d", [userId, start, end]);
  const pom = await db.getAllAsync<{ d: string; m: number | null }>(
    "SELECT date(completed_at / 1000, 'unixepoch') d, SUM(minutes) m FROM c3_pomodoro WHERE user_id = ? AND completed_at >= ? AND completed_at < ? GROUP BY d", [userId, start, end]);
  const am = new Map(ans.map((r) => [r.d, r])); const sm = new Map(att.map((r) => [r.d, r.s ?? 0])); const pm = new Map(pom.map((r) => [r.d, r.m ?? 0]));
  return {
    days,
    minutes: days.map((d) => Math.round(((sm.get(d) ?? 0) / 60 + (pm.get(d) ?? 0)) * 10) / 10),
    answered: days.map((d) => am.get(d)?.n ?? 0),
    accuracyPct: days.map((d) => { const r = am.get(d); return r ? accuracy(r.c ?? 0, r.n) : null; }),
  };
}

export type TopicRow = { id: string; name: string; attempts: number; correct: number; mastery: number };
export type SubjectRow = { id: string; name: string; attempts: number; correct: number; mastery: number | null; topics: TopicRow[] };

/** Progression par matière puis par chapitre, d'après topic_stats (uniquement les chapitres déjà travaillés). */
export async function loadSubjects(db: SQLiteDatabase, userId: string, lang: Lang): Promise<SubjectRow[]> {
  const rows = await db.getAllAsync<{ sid: string; sname: string; tid: string; tname: string; attempts: number; correct: number; mastery: number }>(
    `SELECT s.id sid, s.name_i18n sname, t.id tid, t.name_i18n tname, st.attempts, st.correct, st.mastery
     FROM topic_stats st JOIN topics t ON t.id = st.topic_id JOIN subjects s ON s.id = t.subject_id
     WHERE st.user_id = ? AND st.attempts > 0 ORDER BY s.position, t.position`, [userId]);
  const map = new Map<string, SubjectRow>();
  for (const r of rows) {
    const cur = map.get(r.sid) ?? { id: r.sid, name: localized(r.sname, lang), attempts: 0, correct: 0, mastery: null, topics: [] };
    cur.attempts += r.attempts; cur.correct += r.correct;
    cur.topics.push({ id: r.tid, name: localized(r.tname, lang), attempts: r.attempts, correct: r.correct, mastery: r.mastery });
    map.set(r.sid, cur);
  }
  for (const s of map.values()) s.mastery = s.topics.reduce((a, t) => a + t.mastery, 0) / s.topics.length;
  return [...map.values()];
}

export type MockPoint = { id: string; at: number; average: number };
/** Moyennes des concours blancs rendus (valeurs telles qu'enregistrées par le lot d1, sans conversion de barème). */
export async function loadMockSeries(db: SQLiteDatabase, userId: string): Promise<MockPoint[]> {
  const rows = await db.getAllAsync<{ id: string; at: number; average: number }>(
    "SELECT id, COALESCE(finished_at, created_at) at, average FROM d1_mock_sessions WHERE user_id = ? AND status = 'submitted' AND average IS NOT NULL ORDER BY at", [userId]);
  return rows;
}

export type Dashboard = { daily: Daily; cur: Window; prev: Window; subjects: SubjectRow[]; mocks: MockPoint[]; allActive: Set<string> };

export async function loadDashboard(db: SQLiteDatabase, lang: Lang, rangeDays: number, now = Date.now()): Promise<Dashboard> {
  const userId = await requireUser(db);
  const end = Date.parse(`${dayKey(now)}T00:00:00Z`) + DAY_MS;
  const start = end - rangeDays * DAY_MS;
  const [daily, cur, prev, subjects, mocks, all] = await Promise.all([
    loadDaily(db, userId, now, rangeDays), loadWindow(db, userId, start, end), loadWindow(db, userId, start - rangeDays * DAY_MS, start),
    loadSubjects(db, userId, lang), loadMockSeries(db, userId), loadWindow(db, userId, end - 400 * DAY_MS, end),
  ]);
  return { daily, cur, prev, subjects, mocks, allActive: new Set(all.activeDays) };
}
