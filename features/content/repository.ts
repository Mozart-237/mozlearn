import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { parseAnswerKey, type QuestionData } from './questions';
import type { QuestionKind } from '../scoring/grading';

// ---------- Matières et thèmes ----------
export type TopicItem = {
  id: string;
  name: string;
  summary: string;
  lessonCount: number;
  completedCount: number;
  hasFormulas: boolean;
};

type TopicRow = {
  id: string;
  name_i18n: string;
  summary_i18n: string | null;
  formulas_i18n: string | null;
  lessons: number;
  done: number;
};

export async function loadSubjectName(db: SQLiteDatabase, subjectId: string, lang: Lang): Promise<string> {
  const row = await db.getFirstAsync<{ name_i18n: string }>('SELECT name_i18n FROM subjects WHERE id = ?', [subjectId]);
  return row ? localized(row.name_i18n, lang) : '';
}

export async function listTopics(db: SQLiteDatabase, subjectId: string, lang: Lang): Promise<TopicItem[]> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  const rows = await db.getAllAsync<TopicRow>(
    `SELECT t.id, t.name_i18n, t.summary_i18n, t.formulas_i18n,
            (SELECT COUNT(*) FROM lessons l WHERE l.topic_id = t.id AND l.published = 1) AS lessons,
            (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
              WHERE l.topic_id = t.id AND l.published = 1 AND p.user_id = ? AND p.status = 'completed') AS done
     FROM topics t WHERE t.subject_id = ? ORDER BY t.position`,
    [userId, subjectId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: localized(r.name_i18n, lang),
    summary: r.summary_i18n ? localized(r.summary_i18n, lang) : '',
    lessonCount: r.lessons,
    completedCount: r.done,
    hasFormulas: r.formulas_i18n !== null,
  }));
}

// ---------- Un thème ----------
export type LessonItem = {
  id: string;
  title: string;
  durationMin: number;
  difficulty: number;
  completed: boolean;
  reviewed: boolean;
};

export type TopicDetail = {
  id: string;
  subjectId: string;
  name: string;
  summary: string;
  formulas: string;
  lessons: LessonItem[];
};

export async function loadTopic(db: SQLiteDatabase, topicId: string, lang: Lang): Promise<TopicDetail | null> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  const t = await db.getFirstAsync<{
    id: string; subject_id: string; name_i18n: string; summary_i18n: string | null; formulas_i18n: string | null;
  }>('SELECT id, subject_id, name_i18n, summary_i18n, formulas_i18n FROM topics WHERE id = ?', [topicId]);
  if (!t) return null;
  const rows = await db.getAllAsync<{
    id: string; title_i18n: string; duration_min: number | null; difficulty: number; reviewed: number; done: number;
  }>(
    `SELECT l.id, l.title_i18n, l.duration_min, l.difficulty, l.reviewed,
            (SELECT COUNT(*) FROM lesson_progress p WHERE p.lesson_id = l.id AND p.user_id = ? AND p.status = 'completed') AS done
     FROM lessons l WHERE l.topic_id = ? AND l.published = 1 ORDER BY l.position`,
    [userId, topicId],
  );
  return {
    id: t.id,
    subjectId: t.subject_id,
    name: localized(t.name_i18n, lang),
    summary: t.summary_i18n ? localized(t.summary_i18n, lang) : '',
    formulas: t.formulas_i18n ? localized(t.formulas_i18n, lang) : '',
    lessons: rows.map((l) => ({
      id: l.id,
      title: localized(l.title_i18n, lang),
      durationMin: l.duration_min ?? 0,
      difficulty: l.difficulty,
      completed: l.done > 0,
      reviewed: l.reviewed === 1,
    })),
  };
}

// ---------- Un cours ----------
export type LessonDetail = {
  id: string;
  topicId: string;
  topicName: string;
  title: string;
  body: string;
  durationMin: number;
  reviewed: boolean;
  completed: boolean;
  prevId: string | null;
  nextId: string | null;
};

export async function loadLesson(db: SQLiteDatabase, lessonId: string, lang: Lang): Promise<LessonDetail | null> {
  const userId = (await getSetting(db, 'current_user_id')) ?? '';
  const l = await db.getFirstAsync<{
    id: string; topic_id: string; title_i18n: string; body_i18n: string | null;
    duration_min: number | null; reviewed: number; position: number; topic_name: string;
  }>(
    `SELECT l.id, l.topic_id, l.title_i18n, l.body_i18n, l.duration_min, l.reviewed, l.position, t.name_i18n AS topic_name
     FROM lessons l JOIN topics t ON t.id = l.topic_id WHERE l.id = ? AND l.published = 1`,
    [lessonId],
  );
  if (!l) return null;
  const siblings = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM lessons WHERE topic_id = ? AND published = 1 ORDER BY position',
    [l.topic_id],
  );
  const index = siblings.findIndex((s) => s.id === l.id);
  const done = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND status = 'completed'",
    [userId, lessonId],
  );
  return {
    id: l.id,
    topicId: l.topic_id,
    topicName: localized(l.topic_name, lang),
    title: localized(l.title_i18n, lang),
    body: l.body_i18n ? localized(l.body_i18n, lang) : '',
    durationMin: l.duration_min ?? 0,
    reviewed: l.reviewed === 1,
    completed: (done?.n ?? 0) > 0,
    prevId: index > 0 ? siblings[index - 1].id : null,
    nextId: index >= 0 && index < siblings.length - 1 ? siblings[index + 1].id : null,
  };
}

export async function setLessonCompleted(db: SQLiteDatabase, lessonId: string, completed: boolean): Promise<void> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) throw new Error('no_user');
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO lesson_progress (user_id, lesson_id, status, percent, completed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET
         status = excluded.status, percent = excluded.percent,
         completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
      [userId, lessonId, completed ? 'completed' : 'started', completed ? 100 : 0, completed ? now : null, now],
    );
    const record = await db.getFirstAsync<Record<string, unknown>>(
      'SELECT * FROM lesson_progress WHERE user_id = ? AND lesson_id = ?',
      [userId, lessonId],
    );
    if (record) await enqueueChange(db, 'lesson_progress', `${userId}:${lessonId}`, 'upsert', record, now);
  });
}

// ---------- Questions ----------
type QuestionRow = {
  id: string;
  topic_id: string;
  kind: string;
  statement_i18n: string;
  explanation_i18n: string | null;
  difficulty: number;
  points: number;
  answer_key: string | null;
  reviewed: number;
  frequency: number;
};

type ChoiceRow = { id: string; question_id: string; label_i18n: string; is_correct: number };

export async function hydrateQuestions(db: SQLiteDatabase, rows: QuestionRow[], lang: Lang): Promise<QuestionData[]> {
  if (rows.length === 0) return [];
  const marks = rows.map(() => '?').join(',');
  const choiceRows = await db.getAllAsync<ChoiceRow>(
    `SELECT id, question_id, label_i18n, is_correct FROM choices WHERE question_id IN (${marks}) ORDER BY position`,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({
    id: r.id,
    topicId: r.topic_id,
    kind: r.kind as QuestionKind,
    statement: localized(r.statement_i18n, lang),
    explanation: r.explanation_i18n ? localized(r.explanation_i18n, lang) : '',
    points: r.points,
    difficulty: r.difficulty,
    frequency: r.frequency,
    choices: choiceRows
      .filter((c) => c.question_id === r.id)
      .map((c) => ({ id: c.id, label: localized(c.label_i18n, lang), correct: c.is_correct === 1 })),
    answerKey: parseAnswerKey(r.answer_key),
    reviewed: r.reviewed === 1,
  }));
}

export const QUESTION_COLUMNS =
  'q.id, q.topic_id, q.kind, q.statement_i18n, q.explanation_i18n, q.difficulty, q.points, q.answer_key, q.reviewed, q.frequency';

// ---------- Annales : pays > concours > année > épreuve ----------
export type AnnalePaper = {
  id: string;
  title: string;
  year: number;
  durationMin: number;
  questionCount: number;
};

export type AnnaleExam = {
  examId: string;
  examName: string;
  isExample: boolean;
  papers: AnnalePaper[]; // triées par année décroissante
};

export type AnnaleCountry = { id: string; name: string; examCount: number };

export async function listAnnaleCountries(db: SQLiteDatabase, lang: Lang): Promise<AnnaleCountry[]> {
  const rows = await db.getAllAsync<{ id: string; name_i18n: string; n: number }>(
    `SELECT c.id, c.name_i18n, COUNT(DISTINCT e.id) AS n
     FROM countries c JOIN exams e ON e.country_id = c.id
     JOIN past_papers p ON p.exam_id = e.id
     WHERE c.active = 1 AND e.active = 1 GROUP BY c.id`,
  );
  return rows
    .map((r) => ({ id: r.id, name: localized(r.name_i18n, lang), examCount: r.n }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

export async function listAnnales(db: SQLiteDatabase, countryId: string, lang: Lang): Promise<AnnaleExam[]> {
  const rows = await db.getAllAsync<{
    exam_id: string; code: string; exam_name: string; id: string; title_i18n: string;
    edition_year: number; duration_min: number | null; n: number;
  }>(
    `SELECT e.id AS exam_id, e.code, e.name_i18n AS exam_name, p.id, p.title_i18n, p.edition_year, p.duration_min,
            (SELECT COUNT(*) FROM questions q WHERE q.past_paper_id = p.id AND q.published = 1 AND q.kind <> 'essay') AS n
     FROM past_papers p JOIN exams e ON e.id = p.exam_id
     WHERE e.country_id = ? AND e.active = 1
     ORDER BY e.id, p.edition_year DESC, p.title_i18n`,
    [countryId],
  );
  const byExam = new Map<string, AnnaleExam>();
  for (const r of rows) {
    let exam = byExam.get(r.exam_id);
    if (!exam) {
      exam = { examId: r.exam_id, examName: localized(r.exam_name, lang), isExample: r.code.startsWith('DEMO-'), papers: [] };
      byExam.set(r.exam_id, exam);
    }
    exam.papers.push({
      id: r.id,
      title: localized(r.title_i18n, lang),
      year: r.edition_year,
      durationMin: r.duration_min ?? 0,
      questionCount: r.n,
    });
  }
  return Array.from(byExam.values()).sort((a, b) => a.examName.localeCompare(b.examName, lang));
}

export type AnnalePaperDetail = {
  id: string;
  title: string;
  year: number;
  examName: string;
  isExample: boolean;
  questions: QuestionData[];
};

export async function loadAnnalePaper(db: SQLiteDatabase, paperId: string, lang: Lang): Promise<AnnalePaperDetail | null> {
  const p = await db.getFirstAsync<{ id: string; title_i18n: string; edition_year: number; exam_name: string; code: string }>(
    `SELECT p.id, p.title_i18n, p.edition_year, e.name_i18n AS exam_name, e.code
     FROM past_papers p JOIN exams e ON e.id = p.exam_id WHERE p.id = ?`,
    [paperId],
  );
  if (!p) return null;
  const rows = await db.getAllAsync<QuestionRow>(
    `SELECT ${QUESTION_COLUMNS} FROM questions q
     WHERE q.past_paper_id = ? AND q.published = 1 AND q.kind <> 'essay' ORDER BY q.rowid`,
    [paperId],
  );
  return {
    id: p.id,
    title: localized(p.title_i18n, lang),
    year: p.edition_year,
    examName: localized(p.exam_name, lang),
    isExample: p.code.startsWith('DEMO-'),
    questions: await hydrateQuestions(db, rows, lang),
  };
}
