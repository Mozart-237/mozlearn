import type { SQLiteDatabase } from 'expo-sqlite';
import { EXERCISES, PAST_PAPERS, TOPICS, type QuestionSeed } from '../data/seed/content';

const topicId = (key: string) => `t_${key}`;
const subjectId = (code: string) => `s_${code}`;

// Idempotent : peut être rejoué à chaque changement de SEED_VERSION.
// Les contenus de démonstration restent « non relus » (reviewed = 0) : ils ne sont jamais présentés comme validés.
export async function seedContent(db: SQLiteDatabase, now: number): Promise<void> {
  for (let i = 0; i < TOPICS.length; i += 1) {
    const t = TOPICS[i];
    await db.runAsync(
      `INSERT INTO topics (id, subject_id, position, name_i18n, summary_i18n, formulas_i18n, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         subject_id = excluded.subject_id, position = excluded.position,
         name_i18n = excluded.name_i18n, summary_i18n = excluded.summary_i18n,
         formulas_i18n = excluded.formulas_i18n, updated_at = excluded.updated_at`,
      [
        topicId(t.key),
        subjectId(t.subject),
        i,
        JSON.stringify(t.name),
        JSON.stringify(t.summary),
        t.formulas ? JSON.stringify({ fr: t.formulas }) : null,
        now,
      ],
    );

    for (let j = 0; j < t.lessons.length; j += 1) {
      const l = t.lessons[j];
      await db.runAsync(
        `INSERT INTO lessons (id, topic_id, kind, title_i18n, body_i18n, duration_min, difficulty, position, version, published, updated_at)
         VALUES (?, ?, 'text', ?, ?, ?, ?, ?, 1, 1, ?)
         ON CONFLICT(id) DO UPDATE SET
           title_i18n = excluded.title_i18n, body_i18n = excluded.body_i18n,
           duration_min = excluded.duration_min, difficulty = excluded.difficulty,
           position = excluded.position, updated_at = excluded.updated_at`,
        [
          `l_${t.key}_${j}`,
          topicId(t.key),
          JSON.stringify(l.title),
          JSON.stringify({ fr: l.body }),
          l.durationMin,
          l.difficulty,
          j,
          now,
        ],
      );
    }
  }

  for (const paper of PAST_PAPERS) {
    const examId = `e_ZZ_${paper.examCode}`;
    const paperId = `pp_${paper.key}`;
    await db.runAsync(
      `INSERT INTO past_papers (id, exam_id, edition_year, paper_id, title_i18n, duration_min, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title_i18n = excluded.title_i18n, duration_min = excluded.duration_min,
         paper_id = excluded.paper_id, updated_at = excluded.updated_at`,
      [paperId, examId, paper.year, `p_${examId}_${paper.subject}`, JSON.stringify(paper.title), paper.durationMin, now],
    );

    for (const q of paper.questions) await upsertQuestion(db, q, paperId, paper.year, now);
  }

  for (const q of EXERCISES) await upsertQuestion(db, q, null, null, now);
}

async function upsertQuestion(
  db: SQLiteDatabase,
  q: QuestionSeed,
  paperId: string | null,
  year: number | null,
  now: number,
): Promise<void> {
  const qid = `q_${q.key}`;
  await db.runAsync(
    `INSERT INTO questions
       (id, topic_id, past_paper_id, kind, statement_i18n, explanation_i18n, difficulty, points, year, answer_key, frequency, published, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT(id) DO UPDATE SET
       topic_id = excluded.topic_id, past_paper_id = excluded.past_paper_id, kind = excluded.kind,
       statement_i18n = excluded.statement_i18n, explanation_i18n = excluded.explanation_i18n,
       difficulty = excluded.difficulty, points = excluded.points, year = excluded.year,
       answer_key = excluded.answer_key, frequency = excluded.frequency, updated_at = excluded.updated_at`,
    [
      qid,
      topicId(q.topic),
      paperId,
      q.kind,
      JSON.stringify({ fr: q.statement }),
      JSON.stringify({ fr: q.explanation }),
      q.difficulty,
      q.points ?? 1,
      year,
      q.answerKey ? JSON.stringify(q.answerKey) : null,
      q.frequency ?? 0,
      now,
    ],
  );

  await db.runAsync('DELETE FROM choices WHERE question_id = ?', [qid]);
  const choices = q.choices ?? [];
  for (let k = 0; k < choices.length; k += 1) {
    await db.runAsync(
      'INSERT INTO choices (id, question_id, label_i18n, is_correct, position) VALUES (?, ?, ?, ?, ?)',
      [`${qid}_c${k}`, qid, JSON.stringify(choices[k].label), choices[k].correct ? 1 : 0, k],
    );
  }
}
