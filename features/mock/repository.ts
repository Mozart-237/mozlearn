import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized, newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { QUESTION_COLUMNS, hydrateQuestions } from '../content/repository';
import { toGradable, type QuestionData } from '../content/questions';
import { recordPractice } from '../notebook/repository';
import type { QuestionResult } from '../scoring/grading';
import { analyzeExam, buildRemedialPlan, expectedMsFor, localRank, type AnalysisEntry, type LocalRank, type PostExamAnalysis } from '../postexam/analysis';
import {
  buildMockPlan, rawToUserAnswer, scoreMockExam, scoreMockPaper, specFromRow,
  type MockOutcome, type MockPaperResult, type MockSize, type PaperRow, type PaperSpec, type MockQuestion,
} from './rules';
import { lockPolicy, pauseTimer, resumeTimer, startTimer, tick, remainingSecFor, summarizeEvents, type LockMode, type TimerState } from './timer';

async function requireUser(db: SQLiteDatabase): Promise<string> {
  const id = await getSetting(db, 'current_user_id');
  if (!id) throw new Error('no_user');
  return id;
}

const PAPER_SQL = `SELECT p.id, p.name_i18n AS name, p.subject_id, p.coefficient, p.duration_min, p.format, p.max_score, p.negative_marking,
    p.eliminatory, x.rule_kind, x.rule_threshold, x.rule_scale, x.rule_weight, x.questions
  FROM exam_papers p LEFT JOIN ex_paper_ext x ON x.paper_id = p.id
  WHERE p.exam_id = ? ORDER BY COALESCE(x.position, 99), p.id`;

async function poolFor(db: SQLiteDatabase, subjectId: string | null): Promise<string[]> {
  if (!subjectId) return [];
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT q.id FROM questions q JOIN topics t ON t.id = q.topic_id
     WHERE t.subject_id = ? AND q.published = 1 AND q.kind <> 'essay' ORDER BY q.id`,
    [subjectId],
  );
  return rows.map((r) => r.id);
}

// ---------- Choix du concours ----------
export type MockExamPaper = { spec: PaperSpec; name: string; available: number };
export type MockExamItem = { examId: string; name: string; isExample: boolean; papers: MockExamPaper[]; playable: number };

export async function listMockExams(db: SQLiteDatabase, lang: Lang): Promise<MockExamItem[]> {
  const exams = await db.getAllAsync<{ id: string; name_i18n: string }>(
    `SELECT e.id, e.name_i18n FROM exams e WHERE e.active = 1 AND EXISTS (SELECT 1 FROM exam_papers p WHERE p.exam_id = e.id)`,
  );
  const out: MockExamItem[] = [];
  for (const e of exams) {
    const rows = await db.getAllAsync<PaperRow>(PAPER_SQL, [e.id]);
    const papers: MockExamPaper[] = [];
    for (const r of rows) {
      const spec = specFromRow(r);
      papers.push({ spec, name: localized(r.name, lang), available: (await poolFor(db, r.subject_id)).length });
    }
    out.push({ examId: e.id, name: localized(e.name_i18n, lang), isExample: e.id.startsWith('e_ZZ_'), papers, playable: papers.filter((p) => p.available > 0).length });
  }
  return out.sort((a, b) => b.playable - a.playable || a.name.localeCompare(b.name, lang));
}

// ---------- Création ----------
export async function createMockSession(
  db: SQLiteDatabase,
  input: { examId: string; size: MockSize; mode: LockMode; seed?: number; now?: number },
): Promise<string> {
  const userId = await requireUser(db);
  const now = input.now ?? Date.now();
  const rows = await db.getAllAsync<PaperRow>(PAPER_SQL, [input.examId]);
  if (rows.length === 0) throw new Error('no_papers');
  const specs = rows.map(specFromRow);
  const pools: Record<string, string[]> = {};
  for (const r of rows) pools[r.id] = await poolFor(db, r.subject_id);
  const seed = input.seed ?? Math.floor(Math.random() * 2 ** 31);
  const plan = buildMockPlan({ specs, pools, size: input.size, seed });
  if (!plan.papers.some((p) => p.status === 'ready')) throw new Error('no_questions');

  const id = newId('mk');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO d1_mock_sessions (id, user_id, exam_id, mode, size, seed, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'in_progress', ?, ?)`,
      [id, userId, input.examId, input.mode, input.size, seed, now, now],
    );
    for (let i = 0; i < plan.papers.length; i += 1) {
      const p = plan.papers[i];
      // le nom est conservé sous sa forme multilingue brute
      const spec = { ...p.spec, name: rows[i].name };
      await db.runAsync(
        `INSERT INTO d1_mock_papers (session_id, paper_id, position, status, spec, question_ids, part_ids, duration_sec)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, p.spec.paperId, i, p.status === 'ready' ? 'pending' : 'skipped', JSON.stringify(spec), JSON.stringify(p.questionIds), JSON.stringify(p.partIds), p.durationSec],
      );
    }
  });
  return id;
}

// ---------- Lecture d'une séance ----------
type PaperDbRow = {
  session_id: string; paper_id: string; position: number; status: string; spec: string; question_ids: string; part_ids: string;
  duration_sec: number; timer: string | null; answers: string; times: string; flags: string; result: string | null;
  grade: number | null; started_at: number | null; ended_at: number | null;
};

export type MockPaperState = {
  paperId: string;
  position: number;
  status: 'pending' | 'running' | 'done' | 'expired' | 'skipped';
  spec: PaperSpec;
  name: string;
  questionIds: string[];
  partIds: string[];
  durationSec: number;
  timer: TimerState | null;
  answers: Record<string, string | null>;
  times: Record<string, number>;
  flags: Record<string, boolean>;
  result: MockPaperResult | null;
};

export type MockSessionState = {
  id: string;
  examId: string;
  examName: string;
  mode: LockMode;
  size: MockSize;
  status: 'in_progress' | 'submitted' | 'abandoned';
  createdAt: number;
  finishedAt: number | null;
  average: number | null;
  papers: MockPaperState[];
};

const parse = <T>(s: string | null | undefined, fallback: T): T => {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
};

function toPaperState(r: PaperDbRow, lang: Lang): MockPaperState {
  const spec = parse<PaperSpec>(r.spec, {} as PaperSpec);
  return {
    paperId: r.paper_id,
    position: r.position,
    status: r.status as MockPaperState['status'],
    spec,
    name: localized(spec.name, lang),
    questionIds: parse<string[]>(r.question_ids, []),
    partIds: parse<string[]>(r.part_ids, []),
    durationSec: r.duration_sec,
    timer: parse<TimerState | null>(r.timer, null),
    answers: parse(r.answers, {}),
    times: parse(r.times, {}),
    flags: parse(r.flags, {}),
    result: parse<MockPaperResult | null>(r.result, null),
  };
}

export async function loadMockSession(db: SQLiteDatabase, id: string, lang: Lang): Promise<MockSessionState | null> {
  const userId = await getSetting(db, 'current_user_id');
  const s = await db.getFirstAsync<{
    id: string; exam_id: string; mode: string; size: string; status: string; created_at: number; finished_at: number | null; average: number | null; name_i18n: string;
  }>(
    `SELECT s.id, s.exam_id, s.mode, s.size, s.status, s.created_at, s.finished_at, s.average, e.name_i18n
     FROM d1_mock_sessions s JOIN exams e ON e.id = s.exam_id WHERE s.id = ? AND s.user_id = ?`,
    [id, userId],
  );
  if (!s) return null;
  const rows = await db.getAllAsync<PaperDbRow>('SELECT * FROM d1_mock_papers WHERE session_id = ? ORDER BY position', [id]);
  return {
    id: s.id, examId: s.exam_id, examName: localized(s.name_i18n, lang), mode: s.mode as LockMode, size: s.size as MockSize,
    status: s.status as MockSessionState['status'], createdAt: s.created_at, finishedAt: s.finished_at, average: s.average,
    papers: rows.map((r) => toPaperState(r, lang)),
  };
}

export async function findOpenSession(db: SQLiteDatabase, examId?: string): Promise<{ id: string; examId: string } | null> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return null;
  const row = await db.getFirstAsync<{ id: string; exam_id: string }>(
    `SELECT id, exam_id FROM d1_mock_sessions WHERE user_id = ? AND status = 'in_progress' ${examId ? 'AND exam_id = ?' : ''} ORDER BY created_at DESC LIMIT 1`,
    examId ? [userId, examId] : [userId],
  );
  return row ? { id: row.id, examId: row.exam_id } : null;
}

export async function loadQuestionsByIds(db: SQLiteDatabase, ids: string[], lang: Lang): Promise<QuestionData[]> {
  if (ids.length === 0) return [];
  const rows = await db.getAllAsync<Parameters<typeof hydrateQuestions>[1][number]>(
    `SELECT ${QUESTION_COLUMNS} FROM questions q WHERE q.id IN (${ids.map(() => '?').join(',')})`, ids,
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = ids.map((i) => byId.get(i)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  return hydrateQuestions(db, ordered, lang);
}

// ---------- Déroulement d'une épreuve ----------
async function getPaperRow(db: SQLiteDatabase, sessionId: string, paperId: string): Promise<PaperDbRow> {
  const row = await db.getFirstAsync<PaperDbRow>('SELECT * FROM d1_mock_papers WHERE session_id = ? AND paper_id = ?', [sessionId, paperId]);
  if (!row) throw new Error('no_paper');
  return row;
}

async function sessionMode(db: SQLiteDatabase, sessionId: string): Promise<{ mode: LockMode; status: string }> {
  const s = await db.getFirstAsync<{ mode: string; status: string }>('SELECT mode, status FROM d1_mock_sessions WHERE id = ?', [sessionId]);
  if (!s) throw new Error('no_session');
  return { mode: s.mode as LockMode, status: s.status };
}

export async function recordMockEvent(db: SQLiteDatabase, sessionId: string, paperId: string | null, kind: string, now: number = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO d1_mock_events (id, session_id, paper_id, kind, at) VALUES (?, ?, ?, ?, ?)', [newId('ev'), sessionId, paperId, kind, now]);
}

export async function startPaper(db: SQLiteDatabase, sessionId: string, paperId: string, now: number = Date.now()): Promise<TimerState> {
  const { mode, status } = await sessionMode(db, sessionId);
  if (status !== 'in_progress') throw new Error('session_closed');
  const row = await getPaperRow(db, sessionId, paperId);
  if (row.status === 'running' && row.timer) return parse<TimerState>(row.timer, startTimer(now, row.duration_sec, false));
  if (row.status !== 'pending') throw new Error('paper_not_startable');
  const other = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM d1_mock_papers WHERE session_id = ? AND status = 'running'", [sessionId]);
  if ((other?.n ?? 0) > 0) throw new Error('another_running');
  const timer = startTimer(now, row.duration_sec, lockPolicy(mode).allowPause);
  await db.runAsync("UPDATE d1_mock_papers SET status = 'running', timer = ?, started_at = ? WHERE session_id = ? AND paper_id = ?", [JSON.stringify(timer), now, sessionId, paperId]);
  return timer;
}

/** Bat le minuteur : met à jour la dernière heure vue, consigne un recul d'horloge, renvoie le temps restant. */
export async function heartbeat(db: SQLiteDatabase, sessionId: string, paperId: string, now: number = Date.now()): Promise<{ remainingSec: number; timer: TimerState; clockBack: boolean }> {
  const row = await getPaperRow(db, sessionId, paperId);
  const timer0 = parse<TimerState | null>(row.timer, null);
  if (!timer0 || row.status !== 'running') throw new Error('not_running');
  const { state, clockBack } = tick(timer0, now);
  await db.runAsync('UPDATE d1_mock_papers SET timer = ? WHERE session_id = ? AND paper_id = ?', [JSON.stringify(state), sessionId, paperId]);
  if (clockBack) await recordMockEvent(db, sessionId, paperId, 'clock_back', now);
  return { remainingSec: remainingSecFor(state, now), timer: state, clockBack };
}

export async function setPaused(db: SQLiteDatabase, sessionId: string, paperId: string, paused: boolean, now: number = Date.now()): Promise<TimerState> {
  const row = await getPaperRow(db, sessionId, paperId);
  const timer0 = parse<TimerState | null>(row.timer, null);
  if (!timer0 || row.status !== 'running') throw new Error('not_running');
  const next = paused ? pauseTimer(timer0, now) : resumeTimer(timer0, now);
  if (next !== timer0) {
    await db.runAsync('UPDATE d1_mock_papers SET timer = ? WHERE session_id = ? AND paper_id = ?', [JSON.stringify(next), sessionId, paperId]);
    await recordMockEvent(db, sessionId, paperId, paused ? 'pause' : 'resume', now);
  }
  return next;
}

export async function saveMockAnswer(
  db: SQLiteDatabase,
  sessionId: string,
  paperId: string,
  questionId: string,
  patch: { raw?: string | null; addTimeMs?: number; flagged?: boolean },
  now: number = Date.now(),
): Promise<boolean> {
  const row = await getPaperRow(db, sessionId, paperId);
  const timer = parse<TimerState | null>(row.timer, null);
  if (row.status !== 'running' || !timer) return false;
  if (remainingSecFor(timer, now) === 0) return false; // temps écoulé : plus de modification
  const answers = parse<Record<string, string | null>>(row.answers, {});
  const times = parse<Record<string, number>>(row.times, {});
  const flags = parse<Record<string, boolean>>(row.flags, {});
  if (patch.raw !== undefined) answers[questionId] = patch.raw;
  if (patch.addTimeMs) times[questionId] = (times[questionId] ?? 0) + Math.max(0, Math.round(patch.addTimeMs));
  if (patch.flagged !== undefined) flags[questionId] = patch.flagged;
  const { state } = tick(timer, now);
  await db.runAsync(
    'UPDATE d1_mock_papers SET answers = ?, times = ?, flags = ?, timer = ? WHERE session_id = ? AND paper_id = ?',
    [JSON.stringify(answers), JSON.stringify(times), JSON.stringify(flags), JSON.stringify(state), sessionId, paperId],
  );
  return true;
}

// ---------- Fin d'une épreuve et de la séance ----------
export async function finishPaper(
  db: SQLiteDatabase,
  sessionId: string,
  paperId: string,
  reason: 'submit' | 'expired',
  now: number = Date.now(),
): Promise<MockPaperResult> {
  const row = await getPaperRow(db, sessionId, paperId);
  if (row.status === 'done' || row.status === 'expired') {
    const old = parse<MockPaperResult | null>(row.result, null);
    if (old) return old;
  }
  if (row.status !== 'running') throw new Error('not_running');
  const spec = parse<PaperSpec>(row.spec, {} as PaperSpec);
  const ids = parse<string[]>(row.question_ids, []);
  const questions = await loadQuestionsByIds(db, ids, 'fr');
  const gradables: MockQuestion[] = questions.map((q) => ({ ...toGradable(q), topicId: q.topicId }));
  const answers = parse<Record<string, string | null>>(row.answers, {});
  const ua: Record<string, ReturnType<typeof rawToUserAnswer>> = {};
  for (const g of gradables) ua[g.id] = rawToUserAnswer(g.kind, answers[g.id]);
  const result = scoreMockPaper(spec, gradables, parse<string[]>(row.part_ids, []), ua);
  const status = reason === 'expired' ? 'expired' : 'done';
  await db.runAsync(
    'UPDATE d1_mock_papers SET status = ?, result = ?, grade = ?, ended_at = ? WHERE session_id = ? AND paper_id = ?',
    [status, JSON.stringify(result), result.grade, now, sessionId, paperId],
  );
  return result;
}

export async function isSessionFinished(db: SQLiteDatabase, sessionId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM d1_mock_papers WHERE session_id = ? AND status IN ('pending','running')", [sessionId]);
  return (row?.n ?? 0) === 0;
}

export type StoredOutcome = { outcome: MockOutcome; analysis: PostExamAnalysis; rank: LocalRank };

/** Clôture la séance : moyenne pondérée, règles éliminatoires, analyse, historique, carnet d'erreurs. */
export async function finalizeSession(db: SQLiteDatabase, sessionId: string, now: number = Date.now()): Promise<StoredOutcome> {
  const userId = await requireUser(db);
  const sess = await db.getFirstAsync<{ exam_id: string; status: string; outcome: string | null }>('SELECT exam_id, status, outcome FROM d1_mock_sessions WHERE id = ? AND user_id = ?', [sessionId, userId]);
  if (!sess) throw new Error('no_session');
  if (sess.status === 'submitted' && sess.outcome) return parse<StoredOutcome>(sess.outcome, {} as StoredOutcome);
  const rows = await db.getAllAsync<PaperDbRow>('SELECT * FROM d1_mock_papers WHERE session_id = ? ORDER BY position', [sessionId]);
  const played = rows.filter((r) => r.status === 'done' || r.status === 'expired');
  if (played.length === 0) throw new Error('nothing_played');

  const specs = rows.map((r) => parse<PaperSpec>(r.spec, {} as PaperSpec));
  const results = played.map((r) => parse<MockPaperResult>(r.result, {} as MockPaperResult));
  const outcome = scoreMockExam(specs, results);

  // analyse (avant la mise à jour de la maîtrise par les réponses de cette séance)
  const allIds = [...new Set(rows.flatMap((r) => parse<string[]>(r.question_ids, [])))];
  const questions = await loadQuestionsByIds(db, allIds, 'fr');
  const qById = new Map(questions.map((q) => [q.id, q]));
  const masteryRows = await db.getAllAsync<{ topic_id: string; mastery: number }>('SELECT topic_id, mastery FROM topic_stats WHERE user_id = ?', [userId]);
  const mastery = Object.fromEntries(masteryRows.map((m) => [m.topic_id, m.mastery]));
  const entries: AnalysisEntry[] = [];
  for (const r of played) {
    const res = parse<MockPaperResult>(r.result, {} as MockPaperResult);
    const answers = parse<Record<string, string | null>>(r.answers, {});
    const times = parse<Record<string, number>>(r.times, {});
    const flags = parse<Record<string, boolean>>(r.flags, {});
    for (const qr of res.questions) {
      const q = qById.get(qr.questionId);
      if (!q) continue;
      entries.push({
        questionId: q.id, paperId: r.paper_id, topicId: q.topicId, kind: q.kind, difficulty: q.difficulty, status: qr.status,
        score: qr.score, maxScore: qr.maxScore, timeMs: times[q.id] ?? 0, expectedMs: expectedMsFor(q.kind, q.difficulty),
        answered: qr.status !== 'blank' && answers[q.id] != null, flagged: Boolean(flags[q.id]),
      });
    }
  }
  const analysis = analyzeExam(entries, results.map((r) => ({ paperId: r.paperId, coefficient: r.coefficient, rawMax: r.rawMax, maxScore: r.maxScore })), mastery);
  const prev = await db.getAllAsync<{ average: number }>(
    "SELECT average FROM d1_mock_sessions WHERE user_id = ? AND exam_id = ? AND status = 'submitted' AND id <> ? AND average IS NOT NULL ORDER BY finished_at DESC",
    [userId, sess.exam_id, sessionId],
  );
  const rank = localRank(outcome.average, prev.map((p) => p.average));
  const stored: StoredOutcome = { outcome, analysis, rank };

  const attemptId = newId('at');
  await db.withTransactionAsync(async () => {
    const startedAt = Math.min(...played.map((r) => r.started_at ?? now));
    await db.runAsync(
      `INSERT INTO attempts (id, user_id, test_id, kind, started_at, finished_at, duration_sec, score, max_score, status, updated_at)
       VALUES (?, ?, NULL, 'mock', ?, ?, ?, ?, 20, 'submitted', ?)`,
      [attemptId, userId, startedAt, now, Math.max(0, Math.round((now - startedAt) / 1000)), outcome.average, now],
    );
    for (const e of entries) {
      await db.runAsync(
        `INSERT OR IGNORE INTO attempt_answers (id, attempt_id, question_id, answer, is_correct, score, time_ms, flagged, answered_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
        [newId('aa'), attemptId, e.questionId, e.answered ? (e.status === 'correct' ? 1 : 0) : null, e.score, e.timeMs, e.flagged ? 1 : 0, e.answered ? now : null],
      );
    }
    await db.runAsync(
      "UPDATE d1_mock_sessions SET status = 'submitted', finished_at = ?, average = ?, outcome = ?, attempt_id = ?, updated_at = ? WHERE id = ?",
      [now, outcome.average, JSON.stringify(stored), attemptId, now, sessionId],
    );
    const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT id, user_id, exam_id, mode, size, status, created_at, finished_at, average FROM d1_mock_sessions WHERE id = ?', [sessionId]);
    if (rec) await enqueueChange(db, 'd1_mock_sessions', sessionId, 'upsert', rec, now);
  });

  // carnet d'erreurs et maîtrise (hors transaction : recordPractice ouvre la sienne)
  for (const e of entries) {
    const q = qById.get(e.questionId);
    if (!q) continue;
    const result: QuestionResult = { questionId: e.questionId, status: e.status, score: e.score, maxScore: e.maxScore };
    await recordPractice(db, q, result, e.timeMs).catch(() => undefined);
  }
  return stored;
}

export async function abandonSession(db: SQLiteDatabase, sessionId: string, now: number = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync("UPDATE d1_mock_sessions SET status = 'abandoned', finished_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'in_progress'", [now, now, sessionId, userId]);
  await db.runAsync("UPDATE d1_mock_papers SET status = 'skipped' WHERE session_id = ? AND status IN ('pending','running')", [sessionId]);
}

/**
 * Reprise après interruption : les épreuves dont le temps est écoulé sont corrigées automatiquement,
 * puis la séance est clôturée si plus rien n'est à passer. Renvoie les identifiants d'épreuves expirées.
 */
export async function resumeSession(db: SQLiteDatabase, sessionId: string, now: number = Date.now()): Promise<{ expired: string[]; finished: boolean }> {
  const rows = await db.getAllAsync<PaperDbRow>("SELECT * FROM d1_mock_papers WHERE session_id = ? AND status = 'running'", [sessionId]);
  const expired: string[] = [];
  for (const r of rows) {
    const timer = parse<TimerState | null>(r.timer, null);
    if (!timer) continue;
    const { state, clockBack } = tick(timer, now);
    await db.runAsync('UPDATE d1_mock_papers SET timer = ? WHERE session_id = ? AND paper_id = ?', [JSON.stringify(state), sessionId, r.paper_id]);
    await recordMockEvent(db, sessionId, r.paper_id, clockBack ? 'clock_back' : 'return', now);
    if (remainingSecFor(state, now) === 0) {
      await finishPaper(db, sessionId, r.paper_id, 'expired', now);
      expired.push(r.paper_id);
    }
  }
  const finished = await isSessionFinished(db, sessionId);
  if (finished && (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM d1_mock_papers WHERE session_id = ? AND status IN ('done','expired')", [sessionId]))?.n) {
    await finalizeSession(db, sessionId, now);
  }
  return { expired, finished };
}

// ---------- Historique et résultat ----------
export type MockHistoryItem = { id: string; examId: string; examName: string; status: string; average: number | null; createdAt: number; finishedAt: number | null };

export async function listMockSessions(db: SQLiteDatabase, lang: Lang, limit = 20): Promise<MockHistoryItem[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{ id: string; exam_id: string; name_i18n: string; status: string; average: number | null; created_at: number; finished_at: number | null }>(
    `SELECT s.id, s.exam_id, e.name_i18n, s.status, s.average, s.created_at, s.finished_at FROM d1_mock_sessions s JOIN exams e ON e.id = s.exam_id
     WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT ?`, [userId, limit]);
  return rows.map((r) => ({ id: r.id, examId: r.exam_id, examName: localized(r.name_i18n, lang), status: r.status, average: r.average, createdAt: r.created_at, finishedAt: r.finished_at }));
}

export type MockResultView = {
  session: MockSessionState;
  stored: StoredOutcome;
  topicNames: Record<string, string>;
  questions: Record<string, QuestionData>;
  events: { leaves: number; awayMs: number; clockBacks: number; resumes: number };
};

export async function loadMockResult(db: SQLiteDatabase, sessionId: string, lang: Lang): Promise<MockResultView | null> {
  const session = await loadMockSession(db, sessionId, lang);
  if (!session) return null;
  const row = await db.getFirstAsync<{ outcome: string | null }>('SELECT outcome FROM d1_mock_sessions WHERE id = ?', [sessionId]);
  const stored = parse<StoredOutcome | null>(row?.outcome ?? null, null);
  if (!stored) return null;
  const ids = [...new Set(session.papers.flatMap((p) => p.questionIds))];
  const questions = await loadQuestionsByIds(db, ids, lang);
  const topicIds = [...new Set(questions.map((q) => q.topicId))];
  const names: Record<string, string> = {};
  if (topicIds.length) {
    const tr = await db.getAllAsync<{ id: string; name_i18n: string }>(`SELECT id, name_i18n FROM topics WHERE id IN (${topicIds.map(() => '?').join(',')})`, topicIds);
    for (const t of tr) names[t.id] = localized(t.name_i18n, lang);
  }
  const ev = await db.getAllAsync<{ kind: string; at: number }>('SELECT kind, at FROM d1_mock_events WHERE session_id = ? ORDER BY at', [sessionId]);
  return { session, stored, topicNames: names, questions: Object.fromEntries(questions.map((q) => [q.id, q])), events: summarizeEvents(ev as { kind: 'leave'; at: number }[]) };
}

// ---------- Plan de rattrapage ----------
export type RemedialRow = { id: string; sessionId: string; topicId: string; minutes: number; gain: number; steps: string[]; status: 'todo' | 'done' };

export async function saveRemedialPlan(db: SQLiteDatabase, sessionId: string, budgetMinutes = 120, now: number = Date.now()): Promise<RemedialRow[]> {
  const userId = await requireUser(db);
  const row = await db.getFirstAsync<{ outcome: string | null }>('SELECT outcome FROM d1_mock_sessions WHERE id = ? AND user_id = ?', [sessionId, userId]);
  const stored = parse<StoredOutcome | null>(row?.outcome ?? null, null);
  if (!stored) throw new Error('no_outcome');
  const plan = buildRemedialPlan(stored.analysis.byTopic, budgetMinutes);
  await db.withTransactionAsync(async () => {
    for (const it of plan) {
      const id = `rm_${sessionId}_${it.topicId}`;
      await db.runAsync(
        `INSERT INTO d1_remedial (id, user_id, session_id, topic_id, minutes, gain, steps, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'todo', ?, ?)
         ON CONFLICT(id) DO UPDATE SET minutes = excluded.minutes, gain = excluded.gain, steps = excluded.steps, updated_at = excluded.updated_at`,
        [id, userId, sessionId, it.topicId, it.minutes, it.gainOnAverage, JSON.stringify(it.steps), now, now],
      );
      const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM d1_remedial WHERE id = ?', [id]);
      if (rec) await enqueueChange(db, 'd1_remedial', id, 'upsert', rec, now);
    }
  });
  return listRemedial(db, sessionId);
}

export async function listRemedial(db: SQLiteDatabase, sessionId?: string): Promise<RemedialRow[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{ id: string; session_id: string; topic_id: string; minutes: number; gain: number; steps: string | null; status: string }>(
    `SELECT id, session_id, topic_id, minutes, gain, steps, status FROM d1_remedial WHERE user_id = ? ${sessionId ? 'AND session_id = ?' : ''} ORDER BY status, gain DESC`,
    sessionId ? [userId, sessionId] : [userId]);
  return rows.map((r) => ({ id: r.id, sessionId: r.session_id, topicId: r.topic_id, minutes: r.minutes, gain: r.gain, steps: parse<string[]>(r.steps, []), status: r.status as 'todo' | 'done' }));
}

export async function setRemedialDone(db: SQLiteDatabase, id: string, done: boolean, now: number = Date.now()): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('UPDATE d1_remedial SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?', [done ? 'done' : 'todo', now, id, userId]);
  const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM d1_remedial WHERE id = ?', [id]);
  if (rec) await enqueueChange(db, 'd1_remedial', id, 'upsert', rec, now);
}

// ---------- Tests d'aptitude ----------
export type AptRunInput = {
  types: string[]; startedAt: number; durationSec: number; total: number; correct: number; wrong: number; blank: number;
  score: number; avgTimeMs: number; expired: boolean; detail: unknown;
};

export async function saveAptitudeRun(db: SQLiteDatabase, input: AptRunInput, now: number = Date.now()): Promise<string> {
  const userId = await requireUser(db);
  const id = newId('ap');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO d1_apt_runs (id, user_id, types, started_at, duration_sec, total, correct, wrong, blank, score, avg_time_ms, expired, detail, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, input.types.join(','), input.startedAt, input.durationSec, input.total, input.correct, input.wrong, input.blank, input.score, input.avgTimeMs, input.expired ? 1 : 0, JSON.stringify(input.detail), now],
    );
    const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM d1_apt_runs WHERE id = ?', [id]);
    if (rec) await enqueueChange(db, 'd1_apt_runs', id, 'upsert', rec, now);
  });
  return id;
}

export type AptRunSummary = { id: string; types: string[]; startedAt: number; total: number; correct: number; score: number; avgTimeMs: number; expired: boolean };

export async function listAptitudeRuns(db: SQLiteDatabase, limit = 10): Promise<AptRunSummary[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{ id: string; types: string; started_at: number; total: number; correct: number; score: number; avg_time_ms: number; expired: number }>(
    'SELECT id, types, started_at, total, correct, score, avg_time_ms, expired FROM d1_apt_runs WHERE user_id = ? ORDER BY started_at DESC LIMIT ?', [userId, limit]);
  return rows.map((r) => ({ id: r.id, types: r.types.split(','), startedAt: r.started_at, total: r.total, correct: r.correct, score: r.score, avgTimeMs: r.avg_time_ms, expired: r.expired === 1 }));
}
