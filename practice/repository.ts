import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized, newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { QUESTION_COLUMNS, hydrateQuestions } from '../content/repository';
import type { QuestionData } from '../content/questions';
import { scanAttempt } from '../catalog2/repository';
import { difficultyRange, pickRandom, type DifficultyBand, type SessionEntry } from './session';

// ---------- Choix de la séance ----------
export type PracticeFilters = {
  topicId: string | null;
  subjectId: string | null;
  examId: string | null;
  band: DifficultyBand;
  minFrequency: number; // 0 = toutes
};

export const EMPTY_FILTERS: PracticeFilters = { topicId: null, subjectId: null, examId: null, band: 'all', minFrequency: 0 };

function whereClause(f: PracticeFilters): { sql: string; params: (string | number)[] } {
  const parts = ["q.published = 1", "q.kind <> 'essay'"];
  const params: (string | number)[] = [];
  if (f.topicId) {
    parts.push('q.topic_id = ?');
    params.push(f.topicId);
  }
  if (f.subjectId) {
    parts.push('t.subject_id = ?');
    params.push(f.subjectId);
  }
  if (f.examId) {
    parts.push('pp.exam_id = ?');
    params.push(f.examId);
  }
  if (f.band !== 'all') {
    const [lo, hi] = difficultyRange(f.band);
    parts.push('q.difficulty BETWEEN ? AND ?');
    params.push(lo, hi);
  }
  if (f.minFrequency > 0) {
    parts.push('q.frequency >= ?');
    params.push(f.minFrequency);
  }
  return { sql: parts.join(' AND '), params };
}

const FROM = `FROM questions q
  JOIN topics t ON t.id = q.topic_id
  LEFT JOIN past_papers pp ON pp.id = q.past_paper_id`;

export async function countPracticeQuestions(db: SQLiteDatabase, filters: PracticeFilters): Promise<number> {
  const { sql, params } = whereClause(filters);
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n ${FROM} WHERE ${sql}`, params);
  return row?.n ?? 0;
}

export async function loadPracticeQuestions(
  db: SQLiteDatabase,
  filters: PracticeFilters,
  count: number,
  lang: Lang,
  rand: () => number = Math.random,
): Promise<QuestionData[]> {
  const { sql, params } = whereClause(filters);
  const ids = await db.getAllAsync<{ id: string }>(`SELECT q.id ${FROM} WHERE ${sql}`, params);
  const chosen = pickRandom(ids.map((r) => r.id), count, rand);
  if (chosen.length === 0) return [];
  const marks = chosen.map(() => '?').join(',');
  const rows = await db.getAllAsync<Parameters<typeof hydrateQuestions>[1][number]>(
    `SELECT ${QUESTION_COLUMNS} FROM questions q WHERE q.id IN (${marks})`,
    chosen,
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = chosen.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  return hydrateQuestions(db, ordered, lang);
}

// ---------- Ce qu'on peut choisir à l'écran ----------
export type PracticeOptions = {
  total: number;
  subjects: { id: string; name: string; topics: { id: string; name: string; count: number }[] }[];
  exams: { id: string; name: string; isExample: boolean; count: number }[];
};

export async function loadPracticeOptions(db: SQLiteDatabase, lang: Lang): Promise<PracticeOptions> {
  const topicRows = await db.getAllAsync<{
    topic_id: string; topic_name: string; subject_id: string; subject_name: string; n: number;
  }>(
    `SELECT t.id AS topic_id, t.name_i18n AS topic_name, s.id AS subject_id, s.name_i18n AS subject_name, COUNT(q.id) AS n
     FROM topics t
     JOIN subjects s ON s.id = t.subject_id
     JOIN questions q ON q.topic_id = t.id AND q.published = 1 AND q.kind <> 'essay'
     GROUP BY t.id ORDER BY s.name_i18n, t.position`,
  );
  const subjects: PracticeOptions['subjects'] = [];
  for (const r of topicRows) {
    let subject = subjects.find((s) => s.id === r.subject_id);
    if (!subject) {
      subject = { id: r.subject_id, name: localized(r.subject_name, lang), topics: [] };
      subjects.push(subject);
    }
    subject.topics.push({ id: r.topic_id, name: localized(r.topic_name, lang), count: r.n });
  }
  subjects.sort((a, b) => a.name.localeCompare(b.name, lang));

  const examRows = await db.getAllAsync<{ id: string; code: string; name_i18n: string; n: number }>(
    `SELECT e.id, e.code, e.name_i18n, COUNT(q.id) AS n
     FROM exams e
     JOIN past_papers pp ON pp.exam_id = e.id
     JOIN questions q ON q.past_paper_id = pp.id AND q.published = 1 AND q.kind <> 'essay'
     WHERE e.active = 1
     GROUP BY e.id`,
  );
  const exams = examRows
    .map((r) => ({ id: r.id, name: localized(r.name_i18n, lang), isExample: r.id.startsWith('e_ZZ_'), count: r.n }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));

  const total = await countPracticeQuestions(db, EMPTY_FILTERS);
  return { total, subjects, exams };
}

export async function loadTopicNames(db: SQLiteDatabase, ids: string[], lang: Lang): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const rows = await db.getAllAsync<{ id: string; name_i18n: string }>(
    `SELECT id, name_i18n FROM topics WHERE id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  const out: Record<string, string> = {};
  for (const r of rows) out[r.id] = localized(r.name_i18n, lang);
  return out;
}

// ---------- Historique des séances ----------
export type SaveAttemptInput = {
  kind: 'practice' | 'chapter';
  startedAt: number;
  finishedAt: number;
  expired: boolean;
  entries: SessionEntry[];
  answers: Record<string, string | null>; // réponse brute par question (JSON), null si non répondue
};

export async function saveAttempt(db: SQLiteDatabase, input: SaveAttemptInput): Promise<string | null> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return null;
  const id = newId('at');
  const now = Date.now();
  const score = input.entries.reduce((sum, e) => sum + e.score, 0);
  const maxScore = input.entries.reduce((sum, e) => sum + e.maxScore, 0);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO attempts (id, user_id, test_id, kind, started_at, finished_at, duration_sec, score, max_score, status, updated_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, userId, input.kind, input.startedAt, input.finishedAt,
        Math.max(0, Math.round((input.finishedAt - input.startedAt) / 1000)),
        Math.round(score * 100) / 100, Math.round(maxScore * 100) / 100,
        input.expired ? 'expired' : 'submitted', now,
      ],
    );
    const attempt = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM attempts WHERE id = ?', [id]);
    if (attempt) await enqueueChange(db, 'attempts', id, 'upsert', attempt, now);

    for (const e of input.entries) {
      const answerId = newId('aa');
      await db.runAsync(
        `INSERT INTO attempt_answers (id, attempt_id, question_id, answer, is_correct, score, time_ms, flagged, answered_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          answerId, id, e.questionId, input.answers[e.questionId] ?? null,
          e.status === 'blank' ? null : e.status === 'correct' ? 1 : 0,
          e.score, e.timeMs, e.status === 'blank' ? null : now,
        ],
      );
      const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM attempt_answers WHERE id = ?', [answerId]);
      if (row) await enqueueChange(db, 'attempt_answers', answerId, 'upsert', row, now);
    }
  });
  // Intégrité académique (lot b1) : détection d'anomalies simples, sans jamais bloquer l'enregistrement
  try {
    await scanAttempt(db, id);
  } catch {
    // le contrôle est un indicateur, pas une condition
  }
  return id;
}

export type AttemptSummary = {
  id: string;
  kind: string;
  finishedAt: number;
  score: number;
  maxScore: number;
  durationSec: number;
  expired: boolean;
};

export async function listRecentAttempts(db: SQLiteDatabase, limit = 5): Promise<AttemptSummary[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{
    id: string; kind: string; finished_at: number | null; started_at: number; score: number | null;
    max_score: number | null; duration_sec: number | null; status: string;
  }>(
    `SELECT id, kind, finished_at, started_at, score, max_score, duration_sec, status
     FROM attempts WHERE user_id = ? AND status IN ('submitted','expired')
     ORDER BY COALESCE(finished_at, started_at) DESC LIMIT ?`,
    [userId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    finishedAt: r.finished_at ?? r.started_at,
    score: r.score ?? 0,
    maxScore: r.max_score ?? 0,
    durationSec: r.duration_sec ?? 0,
    expired: r.status === 'expired',
  }));
}

// ---------- Signalement d'une erreur (4.6) ----------
export const REPORT_REASONS = ['statement', 'answer', 'explanation', 'typo', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_MESSAGE_MAX = 500;

// Signale une erreur dans l'énoncé, la bonne réponse ou l'explication.
// Un même élève ne peut avoir qu'un signalement par question et par motif : le renvoyer le met à jour.
export async function reportQuestion(
  db: SQLiteDatabase,
  questionId: string,
  reason: ReportReason,
  message: string,
): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) throw new Error('no_user');
  if (!REPORT_REASONS.includes(reason)) throw new Error('bad_reason');
  const text = message.trim().slice(0, REPORT_MESSAGE_MAX);
  if (reason === 'other' && text.length < 5) throw new Error('message_required');
  const now = Date.now();

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM question_reports WHERE user_id = ? AND question_id = ? AND reason = ?',
      [userId, questionId, reason],
    );
    const id = existing?.id ?? newId('qr');
    if (existing) {
      await db.runAsync(
        "UPDATE question_reports SET message = ?, status = 'open', updated_at = ? WHERE id = ?",
        [text || null, now, id],
      );
    } else {
      await db.runAsync(
        `INSERT INTO question_reports (id, user_id, question_id, reason, message, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
        [id, userId, questionId, reason, text || null, now, now],
      );
    }
    const record = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM question_reports WHERE id = ?', [id]);
    if (record) await enqueueChange(db, 'question_reports', id, 'upsert', record, now);
  });
}

export async function loadReportedReasons(db: SQLiteDatabase, questionId: string): Promise<ReportReason[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{ reason: ReportReason }>(
    'SELECT reason FROM question_reports WHERE user_id = ? AND question_id = ?',
    [userId, questionId],
  );
  return rows.map((r) => r.reason);
}
