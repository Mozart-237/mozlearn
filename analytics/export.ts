import type { SQLiteDatabase } from 'expo-sqlite';
import { DAY_MS } from './stats';
import { loadDaily, loadMockSeries, loadSubjects, requireUser } from './repository';
import { listGoals } from './goals';
import { listReports } from './reports';
import type { Lang } from '../../i18n';

/** Export des données d'étude de la personne (JSON). Aucune donnée d'autrui, aucun champ inventé. */
export async function buildStudyExport(db: SQLiteDatabase, lang: Lang, now = Date.now()) {
  const userId = await requireUser(db);
  const [daily, subjects, mocks, goals, reports] = await Promise.all([loadDaily(db, userId, now, 90), loadSubjects(db, userId, lang), loadMockSeries(db, userId), listGoals(db), listReports(db, 100)]);
  return {
    generatedAt: new Date(now).toISOString(), windowDays: 90, since: new Date(now - 90 * DAY_MS).toISOString().slice(0, 10),
    daily: daily.days.map((d, i) => ({ day: d, minutes: daily.minutes[i], answered: daily.answered[i], accuracyPct: daily.accuracyPct[i] })),
    subjects, mocks: mocks.map((m) => ({ at: new Date(m.at).toISOString(), average: m.average })), goals, reports,
  };
}
export type StudyExport = Awaited<ReturnType<typeof buildStudyExport>>;

export function exportCsv(e: StudyExport): string {
  const head = 'day,minutes,answered,accuracy_pct';
  return [head, ...e.daily.map((r) => `${r.day},${r.minutes},${r.answered},${r.accuracyPct ?? ''}`)].join('\n');
}
