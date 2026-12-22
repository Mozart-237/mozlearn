import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { loadAiConfig } from './config';
import { allocateMinutes, dropoutRisk, readiness, type DropoutLevel, type Readiness } from './predict';
import { requireUser } from './repository';

export type Insights = { readiness: Readiness; activeDays: number; windowDays: number; dropout: { level: DropoutLevel; daysSince: number | null; medianGap: number | null }; weakTopics: { id: string; name: string; mastery: number }[] };

export async function loadInsights(db: SQLiteDatabase, lang: Lang, now = Date.now()): Promise<Insights> {
  const userId = await requireUser(db);
  const cfg = await loadAiConfig(db);
  const since = now - cfg.windowDays * 86400000;
  const a = await db.getFirstAsync<{ c: number | null; n: number }>(
    `SELECT SUM(CASE WHEN aa.is_correct = 1 THEN 1 ELSE 0 END) c, COUNT(*) n FROM attempt_answers aa JOIN attempts t ON t.id = aa.attempt_id WHERE t.user_id = ? AND t.started_at >= ? AND aa.is_correct IS NOT NULL`, [userId, since]);
  const days = await db.getAllAsync<{ d: string }>('SELECT DISTINCT date(started_at / 1000, \'unixepoch\') d FROM attempts WHERE user_id = ? AND started_at >= ? ORDER BY d', [userId, since]);
  const keys = days.map((r) => r.d);
  const topics = await db.getAllAsync<{ topic_id: string; mastery: number; name_i18n: string }>('SELECT s.topic_id, s.mastery, t.name_i18n FROM topic_stats s JOIN topics t ON t.id = s.topic_id WHERE s.user_id = ? AND s.attempts > 0 ORDER BY s.mastery ASC LIMIT 5', [userId]);
  return {
    readiness: readiness({ correct: a?.c ?? 0, answered: a?.n ?? 0, activeDays: keys.length, windowDays: cfg.windowDays, minAnswers: cfg.minAnswersForPrediction }),
    activeDays: keys.length, windowDays: cfg.windowDays,
    dropout: dropoutRisk(keys, new Date(now).toISOString().slice(0, 10)),
    weakTopics: topics.map((t) => ({ id: t.topic_id, name: localized(t.name_i18n, lang), mastery: t.mastery })),
  };
}
export { allocateMinutes };
