import type { SQLiteDatabase } from 'expo-sqlite';
import type { Messages } from '../../i18n';
import { newId } from '../../db/helpers';
import { DAY_MS, accuracy, dayKey } from './stats';
import { loadWindow, requireUser } from './repository';

export type ReportPeriod = 'week' | 'month';
export type ReportData = {
  days: number; answered: number; correct: number; studyMin: number; activeDays: number; lessonsDone: number; cardsReviewed: number;
  prevStudyMin: number; prevAnswered: number; prevCorrect: number; goalsDone: number; goalsTotal: number;
};
export type ReportRow = { id: string; period: ReportPeriod; startDay: string; endDay: string; data: ReportData; createdAt: number };

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** Texte factuel : uniquement les chiffres enregistrés, aucune interprétation ni conseil inventé. */
export function reportLines(c: Messages['wp_f'], r: Pick<ReportRow, 'startDay' | 'endDay' | 'data'>): string[] {
  const d = r.data;
  const lines = [fill(c.rPeriod, { from: r.startDay, to: r.endDay })];
  const none = d.answered === 0 && d.studyMin === 0 && d.activeDays === 0 && d.lessonsDone === 0 && d.cardsReviewed === 0;
  if (none) lines.push(c.rLineNone);
  else {
    lines.push(fill(c.rLineStudy, { min: d.studyMin, prev: d.prevStudyMin }));
    lines.push(d.answered > 0 ? fill(c.rLineAnswers, { n: d.answered, c: d.correct, p: accuracy(d.correct, d.answered) ?? 0 }) : c.rLineNoAnswers);
    if (d.prevAnswered > 0 && d.answered > 0) lines.push(fill(c.rLinePrevAcc, { p: accuracy(d.prevCorrect, d.prevAnswered) ?? 0 }));
    lines.push(fill(c.rLineDays, { n: d.activeDays, total: d.days }));
    lines.push(fill(c.rLineLessons, { n: d.lessonsDone }));
    lines.push(fill(c.rLineCards, { n: d.cardsReviewed }));
  }
  if (d.goalsTotal > 0) lines.push(fill(c.rLineGoals, { done: d.goalsDone, total: d.goalsTotal }));
  return lines;
}

export async function generateReport(db: SQLiteDatabase, period: ReportPeriod, now = Date.now()): Promise<ReportRow> {
  const userId = await requireUser(db);
  const days = period === 'week' ? 7 : 30;
  const end = Date.parse(`${dayKey(now)}T00:00:00Z`) + DAY_MS;
  const start = end - days * DAY_MS;
  const [w, p] = await Promise.all([loadWindow(db, userId, start, end), loadWindow(db, userId, start - days * DAY_MS, start)]);
  const g = await db.getFirstAsync<{ total: number; done: number | null }>("SELECT COUNT(*) total, SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) done FROM f_goals WHERE user_id = ? AND status != 'archived'", [userId]);
  const data: ReportData = {
    days, answered: w.answered, correct: w.correct, studyMin: Math.round(w.studySec / 60), activeDays: w.activeDays.length, lessonsDone: w.lessonsDone, cardsReviewed: w.cardsReviewed,
    prevStudyMin: Math.round(p.studySec / 60), prevAnswered: p.answered, prevCorrect: p.correct, goalsDone: g?.done ?? 0, goalsTotal: g?.total ?? 0,
  };
  const row: ReportRow = { id: newId('frp'), period, startDay: dayKey(start), endDay: dayKey(end - DAY_MS), data, createdAt: now };
  await db.runAsync('INSERT INTO f_reports (id, user_id, period, start_day, end_day, data, created_at) VALUES (?,?,?,?,?,?,?)', [row.id, userId, period, row.startDay, row.endDay, JSON.stringify(data), now]);
  return row;
}

export async function listReports(db: SQLiteDatabase, limit = 20): Promise<ReportRow[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<{ id: string; period: ReportPeriod; start_day: string; end_day: string; data: string; created_at: number }>(
    'SELECT id, period, start_day, end_day, data, created_at FROM f_reports WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?', [userId, limit]);
  return rows.map((r) => ({ id: r.id, period: r.period, startDay: r.start_day, endDay: r.end_day, data: JSON.parse(r.data) as ReportData, createdAt: r.created_at }));
}
export async function deleteReport(db: SQLiteDatabase, id: string): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('DELETE FROM f_reports WHERE id = ? AND user_id = ?', [id, userId]);
}
