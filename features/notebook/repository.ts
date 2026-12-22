import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { QUESTION_COLUMNS, hydrateQuestions } from '../content/repository';
import type { QuestionData } from '../content/questions';
import { nextTopicReviewDays, updateMastery } from '../learning/algorithms';
import { classifyError, type ErrorType } from '../scoring/errors';
import type { QuestionResult } from '../scoring/grading';
import { isDue, onReview, onWrongAnswer, type NotebookState } from './schedule';

type EntryRow = {
  question_id: string;
  error_type: string;
  wrong_count: number;
  ease: number;
  interval_days: number;
  reps: number;
  lapses: number;
  due_at: number;
  mastered: number;
};

function toState(r: EntryRow): NotebookState {
  return {
    ease: r.ease,
    intervalDays: r.interval_days,
    reps: r.reps,
    lapses: r.lapses,
    wrongCount: r.wrong_count,
    dueAt: r.due_at,
    mastered: r.mastered === 1,
  };
}

async function syncRecord(db: SQLiteDatabase, table: string, entityId: string, where: string, params: unknown[], now: number) {
  const record = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE ${where}`, params);
  if (record) await enqueueChange(db, table, entityId, 'upsert', record, now);
}

const EXPECTED_MS_PER_DIFFICULTY = 30000;

// À appeler après chaque question répondue en entraînement :
// met à jour les statistiques du thème et, en cas d'erreur, le carnet d'erreurs.
// Renvoie le type d'erreur si la question vient d'être ajoutée au carnet.
export async function recordPractice(
  db: SQLiteDatabase,
  question: QuestionData,
  result: QuestionResult,
  timeMs: number,
): Promise<ErrorType | null> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return null;
  const now = Date.now();
  const counted = result.status !== 'blank' && result.status !== 'pending';
  const correct = result.status === 'correct';
  let added: ErrorType | null = null;

  await db.withTransactionAsync(async () => {
    const stats = await db.getFirstAsync<{ attempts: number; correct: number; mastery: number; avg_time_ms: number | null }>(
      'SELECT attempts, correct, mastery, avg_time_ms FROM topic_stats WHERE user_id = ? AND topic_id = ?',
      [userId, question.topicId],
    );
    const mastery = stats?.mastery ?? 0.3;

    if (counted) {
      const attempts = (stats?.attempts ?? 0) + 1;
      const newMastery = updateMastery(mastery, correct, question.difficulty);
      const avg = Math.round(((stats?.avg_time_ms ?? timeMs) * (attempts - 1) + timeMs) / attempts);
      await db.runAsync(
        `INSERT INTO topic_stats (user_id, topic_id, attempts, correct, avg_time_ms, mastery, last_seen_at, next_review_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, topic_id) DO UPDATE SET
           attempts = excluded.attempts, correct = excluded.correct, avg_time_ms = excluded.avg_time_ms,
           mastery = excluded.mastery, last_seen_at = excluded.last_seen_at, next_review_at = excluded.next_review_at`,
        [
          userId,
          question.topicId,
          attempts,
          (stats?.correct ?? 0) + (correct ? 1 : 0),
          avg,
          newMastery,
          now,
          now + nextTopicReviewDays(newMastery) * 86400000,
        ],
      );
      await syncRecord(db, 'topic_stats', `${userId}:${question.topicId}`, 'user_id = ? AND topic_id = ?', [userId, question.topicId], now);
    }

    if (result.status === 'wrong') {
      const type =
        classifyError({
          result,
          timeMs,
          expectedMs: question.difficulty * EXPECTED_MS_PER_DIFFICULTY,
          topicMastery: mastery,
        }) ?? 'gap';
      const prev = await db.getFirstAsync<EntryRow>(
        'SELECT * FROM error_notebook WHERE user_id = ? AND question_id = ?',
        [userId, question.id],
      );
      const next = onWrongAnswer(prev ? toState(prev) : null, now);
      await db.runAsync(
        `INSERT INTO error_notebook
           (user_id, question_id, error_type, wrong_count, ease, interval_days, reps, lapses, due_at, last_wrong_at, mastered, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT(user_id, question_id) DO UPDATE SET
           error_type = excluded.error_type, wrong_count = excluded.wrong_count, ease = excluded.ease,
           interval_days = excluded.interval_days, reps = excluded.reps, lapses = excluded.lapses,
           due_at = excluded.due_at, last_wrong_at = excluded.last_wrong_at, mastered = 0, updated_at = excluded.updated_at`,
        [userId, question.id, type, next.wrongCount, next.ease, next.intervalDays, next.reps, next.lapses, next.dueAt, now, now],
      );
      await syncRecord(db, 'error_notebook', `${userId}:${question.id}`, 'user_id = ? AND question_id = ?', [userId, question.id], now);
      if (!prev) added = type;
    }
  });
  return added;
}

// ---------- Lecture du carnet ----------
export type NotebookItem = {
  questionId: string;
  statement: string;
  topicName: string;
  errorType: ErrorType;
  wrongCount: number;
  dueAt: number;
  mastered: boolean;
  due: boolean;
};

export type NotebookSummary = { total: number; due: number; mastered: number; items: NotebookItem[] };

export async function loadNotebook(db: SQLiteDatabase, lang: Lang): Promise<NotebookSummary> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return { total: 0, due: 0, mastered: 0, items: [] };
  const rows = await db.getAllAsync<EntryRow & { statement_i18n: string; topic_name: string }>(
    `SELECT n.*, q.statement_i18n, t.name_i18n AS topic_name
     FROM error_notebook n JOIN questions q ON q.id = n.question_id JOIN topics t ON t.id = q.topic_id
     WHERE n.user_id = ? ORDER BY n.mastered, n.due_at`,
    [userId],
  );
  const now = Date.now();
  const items = rows.map((r) => ({
    questionId: r.question_id,
    statement: localized(r.statement_i18n, lang),
    topicName: localized(r.topic_name, lang),
    errorType: r.error_type as ErrorType,
    wrongCount: r.wrong_count,
    dueAt: r.due_at,
    mastered: r.mastered === 1,
    due: isDue({ dueAt: r.due_at, mastered: r.mastered === 1 }, now),
  }));
  return {
    total: items.length,
    due: items.filter((i) => i.due).length,
    mastered: items.filter((i) => i.mastered).length,
    items,
  };
}

export async function loadDueQuestions(db: SQLiteDatabase, lang: Lang, limit: number = 10): Promise<QuestionData[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{
    id: string; topic_id: string; kind: string; statement_i18n: string; explanation_i18n: string | null;
    difficulty: number; points: number; answer_key: string | null; reviewed: number; frequency: number;
  }>(
    `SELECT ${QUESTION_COLUMNS} FROM error_notebook n JOIN questions q ON q.id = n.question_id
     WHERE n.user_id = ? AND n.mastered = 0 AND n.due_at <= ? ORDER BY n.due_at LIMIT ?`,
    [userId, Date.now(), limit],
  );
  return hydrateQuestions(db, rows, lang);
}

// Résultat d'une révision : bonne réponse -> prochaine révision plus tard ; mauvaise -> demain
export async function submitReview(db: SQLiteDatabase, questionId: string, correct: boolean): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return;
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    const prev = await db.getFirstAsync<EntryRow>(
      'SELECT * FROM error_notebook WHERE user_id = ? AND question_id = ?',
      [userId, questionId],
    );
    if (!prev) return;
    const next = onReview(toState(prev), correct, now);
    await db.runAsync(
      `UPDATE error_notebook SET wrong_count = ?, ease = ?, interval_days = ?, reps = ?, lapses = ?,
              due_at = ?, mastered = ?, updated_at = ? WHERE user_id = ? AND question_id = ?`,
      [next.wrongCount, next.ease, next.intervalDays, next.reps, next.lapses, next.dueAt, next.mastered ? 1 : 0, now, userId, questionId],
    );
    await syncRecord(db, 'error_notebook', `${userId}:${questionId}`, 'user_id = ? AND question_id = ?', [userId, questionId], now);
  });
}

export async function removeFromNotebook(db: SQLiteDatabase, questionId: string): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return;
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM error_notebook WHERE user_id = ? AND question_id = ?', [userId, questionId]);
    await enqueueChange(db, 'error_notebook', `${userId}:${questionId}`, 'delete', null, now);
  });
}
