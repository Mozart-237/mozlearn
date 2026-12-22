import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized, newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import {
  calibrateDifficulty, canTransition, likePattern, type Calibration, type QBankFilters, type QualityStatus,
} from './filters';

async function requireUser(db: SQLiteDatabase): Promise<string> {
  const id = await getSetting(db, 'current_user_id');
  if (!id) throw new Error('no_user');
  return id;
}

// ---------- Liste filtrée ----------
export type QBankRow = {
  id: string; topicId: string; topicName: string; subjectId: string; kind: string; statement: string; difficulty: number;
  frequency: number; reviewed: boolean; quality: QualityStatus; version: number; favorite: boolean; reports: number;
};

function buildWhere(f: QBankFilters, userId: string | null): { sql: string; params: (string | number)[] } {
  const parts = ['q.published = 1'];
  const params: (string | number)[] = [];
  if (f.subjectId) { parts.push('t.subject_id = ?'); params.push(f.subjectId); }
  if (f.topicId) { parts.push('q.topic_id = ?'); params.push(f.topicId); }
  if (f.examId) { parts.push('pp.exam_id = ?'); params.push(f.examId); }
  if (f.difficulty) { parts.push('q.difficulty = ?'); params.push(f.difficulty); }
  if (f.minFrequency > 0) { parts.push('q.frequency >= ?'); params.push(f.minFrequency); }
  if (f.review === 'reviewed') parts.push('q.reviewed = 1');
  if (f.review === 'unreviewed') parts.push('q.reviewed = 0');
  if (f.quality !== 'all') {
    parts.push("COALESCE(ql.status, CASE WHEN q.reviewed = 1 THEN 'approved' ELSE 'draft' END) = ?");
    params.push(f.quality);
  }
  if (f.favoritesOnly) {
    parts.push("EXISTS (SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.entity = 'question' AND b.entity_id = q.id)");
    params.push(userId ?? '');
  }
  if (f.search.trim()) { parts.push("LOWER(q.statement_i18n) LIKE ? ESCAPE '\\'"); params.push(likePattern(f.search)); }
  return { sql: parts.join(' AND '), params };
}

const FROM = `FROM questions q JOIN topics t ON t.id = q.topic_id
  LEFT JOIN past_papers pp ON pp.id = q.past_paper_id
  LEFT JOIN d1_question_quality ql ON ql.question_id = q.id`;

export async function countQuestions(db: SQLiteDatabase, f: QBankFilters): Promise<number> {
  const userId = await getSetting(db, 'current_user_id');
  const { sql, params } = buildWhere(f, userId);
  return (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n ${FROM} WHERE ${sql}`, params))?.n ?? 0;
}

export async function listQuestions(db: SQLiteDatabase, f: QBankFilters, lang: Lang, limit = 30, offset = 0): Promise<QBankRow[]> {
  const userId = await getSetting(db, 'current_user_id');
  const { sql, params } = buildWhere(f, userId);
  const rows = await db.getAllAsync<{
    id: string; topic_id: string; topic_name: string; subject_id: string; kind: string; statement_i18n: string; difficulty: number;
    frequency: number; reviewed: number; qstatus: string | null; qversion: number | null; fav: number; reports: number;
  }>(
    `SELECT q.id, q.topic_id, t.name_i18n AS topic_name, t.subject_id, q.kind, q.statement_i18n, q.difficulty, q.frequency, q.reviewed,
       ql.status AS qstatus, ql.version AS qversion,
       EXISTS (SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.entity = 'question' AND b.entity_id = q.id) AS fav,
       (SELECT COUNT(*) FROM question_reports r WHERE r.question_id = q.id AND r.status = 'open') AS reports
     ${FROM} WHERE ${sql} ORDER BY t.subject_id, t.position, q.id LIMIT ? OFFSET ?`,
    [userId ?? '', ...params, limit, offset],
  );
  return rows.map((r) => ({
    id: r.id, topicId: r.topic_id, topicName: localized(r.topic_name, lang), subjectId: r.subject_id, kind: r.kind,
    statement: localized(r.statement_i18n, lang), difficulty: r.difficulty, frequency: r.frequency, reviewed: r.reviewed === 1,
    quality: (r.qstatus as QualityStatus | null) ?? (r.reviewed === 1 ? 'approved' : 'draft'), version: r.qversion ?? 1,
    favorite: r.fav === 1, reports: r.reports,
  }));
}

export type QBankOptions = { subjects: { id: string; name: string; topics: { id: string; name: string; count: number }[] }[]; total: number };

export async function loadQBankOptions(db: SQLiteDatabase, lang: Lang): Promise<QBankOptions> {
  const rows = await db.getAllAsync<{ tid: string; tname: string; sid: string; sname: string; n: number }>(
    `SELECT t.id AS tid, t.name_i18n AS tname, s.id AS sid, s.name_i18n AS sname, COUNT(q.id) AS n
     FROM topics t JOIN subjects s ON s.id = t.subject_id JOIN questions q ON q.topic_id = t.id AND q.published = 1
     GROUP BY t.id ORDER BY s.name_i18n, t.position`);
  const subjects: QBankOptions['subjects'] = [];
  let total = 0;
  for (const r of rows) {
    let s = subjects.find((x) => x.id === r.sid);
    if (!s) { s = { id: r.sid, name: localized(r.sname, lang), topics: [] }; subjects.push(s); }
    s.topics.push({ id: r.tid, name: localized(r.tname, lang), count: r.n });
    total += r.n;
  }
  return { subjects, total };
}

// ---------- Favoris (table bookmarks existante) ----------
export async function toggleFavorite(db: SQLiteDatabase, questionId: string, now: number = Date.now()): Promise<boolean> {
  const userId = await requireUser(db);
  let result = false;
  await db.withTransactionAsync(async () => {
    const ex = await db.getFirstAsync<{ id: string }>("SELECT id FROM bookmarks WHERE user_id = ? AND entity = 'question' AND entity_id = ?", [userId, questionId]);
    if (ex) {
      await db.runAsync('DELETE FROM bookmarks WHERE id = ?', [ex.id]);
      await enqueueChange(db, 'bookmarks', ex.id, 'delete', null, now);
      result = false;
    } else {
      const id = newId('bm');
      await db.runAsync("INSERT INTO bookmarks (id, user_id, entity, entity_id, note, created_at) VALUES (?, ?, 'question', ?, NULL, ?)", [id, userId, questionId, now]);
      const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM bookmarks WHERE id = ?', [id]);
      if (rec) await enqueueChange(db, 'bookmarks', id, 'upsert', rec, now);
      result = true;
    }
  });
  return result;
}

// ---------- Versions et qualité ----------
type Snapshot = { statement_i18n: string; explanation_i18n: string | null; answer_key: string | null; difficulty: number; choices: { id: string; label_i18n: string; is_correct: number; position: number }[] };

async function snapshotOf(db: SQLiteDatabase, questionId: string): Promise<Snapshot | null> {
  const q = await db.getFirstAsync<{ statement_i18n: string; explanation_i18n: string | null; answer_key: string | null; difficulty: number }>(
    'SELECT statement_i18n, explanation_i18n, answer_key, difficulty FROM questions WHERE id = ?', [questionId]);
  if (!q) return null;
  const choices = await db.getAllAsync<Snapshot['choices'][number]>('SELECT id, label_i18n, is_correct, position FROM choices WHERE question_id = ? ORDER BY position', [questionId]);
  return { ...q, choices };
}

export type QualityInfo = { status: QualityStatus; note: string | null; version: number; updatedAt: number | null };

export async function getQuality(db: SQLiteDatabase, questionId: string): Promise<QualityInfo> {
  const row = await db.getFirstAsync<{ status: string; note: string | null; version: number; updated_at: number }>('SELECT status, note, version, updated_at FROM d1_question_quality WHERE question_id = ?', [questionId]);
  if (row) return { status: row.status as QualityStatus, note: row.note, version: row.version, updatedAt: row.updated_at };
  const q = await db.getFirstAsync<{ reviewed: number }>('SELECT reviewed FROM questions WHERE id = ?', [questionId]);
  return { status: q?.reviewed === 1 ? 'approved' : 'draft', note: null, version: 1, updatedAt: null };
}

/** Change le statut de relecture. « approved » marque la question comme relue ; tout autre statut la remet « non relue ». */
export async function setQualityStatus(db: SQLiteDatabase, questionId: string, to: QualityStatus, note: string | null, now: number = Date.now()): Promise<void> {
  const cur = await getQuality(db, questionId);
  if (cur.status !== to && !canTransition(cur.status, to)) throw new Error('bad_transition');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO d1_question_quality (question_id, status, note, version, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(question_id) DO UPDATE SET status = excluded.status, note = excluded.note, updated_at = excluded.updated_at`,
      [questionId, to, note, cur.version, now]);
    await db.runAsync('UPDATE questions SET reviewed = ?, published = ?, updated_at = ? WHERE id = ?', [to === 'approved' ? 1 : 0, to === 'retired' ? 0 : 1, now, questionId]);
    const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM d1_question_quality WHERE question_id = ?', [questionId]);
    if (rec) await enqueueChange(db, 'd1_question_quality', questionId, 'upsert', rec, now);
  });
}

export type QuestionPatch = { statement_i18n?: string; explanation_i18n?: string | null; answer_key?: string | null; difficulty?: number };

/**
 * Correction et republication traçables : l'ancienne version est conservée, la version augmente, la question repasse
 * « à relire » et les signalements ouverts qui la concernent sont marqués corrigés.
 */
export async function republishQuestion(db: SQLiteDatabase, questionId: string, patch: QuestionPatch, note: string, now: number = Date.now()): Promise<number> {
  const snap = await snapshotOf(db, questionId);
  if (!snap) throw new Error('no_question');
  const cur = await getQuality(db, questionId);
  const next = cur.version + 1;
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO d1_question_versions (question_id, version, snapshot, note, created_at) VALUES (?, ?, ?, ?, ?)', [questionId, cur.version, JSON.stringify(snap), note, now]);
    await db.runAsync(
      `UPDATE questions SET statement_i18n = ?, explanation_i18n = ?, answer_key = ?, difficulty = ?, reviewed = 0, updated_at = ? WHERE id = ?`,
      [patch.statement_i18n ?? snap.statement_i18n, patch.explanation_i18n !== undefined ? patch.explanation_i18n : snap.explanation_i18n,
        patch.answer_key !== undefined ? patch.answer_key : snap.answer_key, patch.difficulty ?? snap.difficulty, now, questionId]);
    await db.runAsync(
      `INSERT INTO d1_question_quality (question_id, status, note, version, updated_at) VALUES (?, 'in_review', ?, ?, ?)
       ON CONFLICT(question_id) DO UPDATE SET status = 'in_review', note = excluded.note, version = excluded.version, updated_at = excluded.updated_at`,
      [questionId, note, next, now]);
    await db.runAsync("UPDATE question_reports SET status = 'fixed', updated_at = ? WHERE question_id = ? AND status = 'open'", [now, questionId]);
    const rec = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM d1_question_quality WHERE question_id = ?', [questionId]);
    if (rec) await enqueueChange(db, 'd1_question_quality', questionId, 'upsert', rec, now);
  });
  return next;
}

export type VersionRow = { version: number; note: string | null; createdAt: number; statement: string };

export async function listVersions(db: SQLiteDatabase, questionId: string, lang: Lang): Promise<VersionRow[]> {
  const rows = await db.getAllAsync<{ version: number; note: string | null; created_at: number; snapshot: string }>(
    'SELECT version, note, created_at, snapshot FROM d1_question_versions WHERE question_id = ? ORDER BY version DESC', [questionId]);
  return rows.map((r) => {
    let statement = '';
    try { statement = localized((JSON.parse(r.snapshot) as Snapshot).statement_i18n, lang); } catch { /* snapshot illisible */ }
    return { version: r.version, note: r.note, createdAt: r.created_at, statement };
  });
}

// ---------- Calibrage de difficulté sur les essais de l'élève ----------
export async function loadCalibration(db: SQLiteDatabase, questionId: string): Promise<Calibration> {
  const userId = await getSetting(db, 'current_user_id');
  const q = await db.getFirstAsync<{ difficulty: number }>('SELECT difficulty FROM questions WHERE id = ?', [questionId]);
  const s = userId
    ? await db.getFirstAsync<{ n: number; ok: number | null }>(
        `SELECT COUNT(*) AS n, SUM(a.is_correct) AS ok FROM attempt_answers a JOIN attempts t ON t.id = a.attempt_id
         WHERE a.question_id = ? AND t.user_id = ? AND a.is_correct IS NOT NULL`, [questionId, userId])
    : null;
  return calibrateDifficulty({ declared: q?.difficulty ?? 1, answered: s?.n ?? 0, correct: s?.ok ?? 0 });
}

export async function qualityOverview(db: SQLiteDatabase): Promise<{ total: number; reviewed: number; byStatus: Record<string, number>; openReports: number }> {
  const total = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM questions WHERE published = 1'))?.n ?? 0;
  const reviewed = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM questions WHERE published = 1 AND reviewed = 1'))?.n ?? 0;
  const rows = await db.getAllAsync<{ s: string; n: number }>(
    `SELECT COALESCE(ql.status, CASE WHEN q.reviewed = 1 THEN 'approved' ELSE 'draft' END) AS s, COUNT(*) AS n
     FROM questions q LEFT JOIN d1_question_quality ql ON ql.question_id = q.id WHERE q.published = 1 GROUP BY s`);
  const openReports = (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM question_reports WHERE status = 'open'"))?.n ?? 0;
  return { total, reviewed, byStatus: Object.fromEntries(rows.map((r) => [r.s, r.n])), openReports };
}

export type OpenReport = { id: string; questionId: string; reason: string; message: string | null; createdAt: number; statement: string };

export async function listOpenReports(db: SQLiteDatabase, lang: Lang, limit = 30): Promise<OpenReport[]> {
  const userId = await getSetting(db, 'current_user_id');
  if (!userId) return [];
  const rows = await db.getAllAsync<{ id: string; question_id: string; reason: string; message: string | null; created_at: number; statement_i18n: string }>(
    `SELECT r.id, r.question_id, r.reason, r.message, r.created_at, q.statement_i18n FROM question_reports r JOIN questions q ON q.id = r.question_id
     WHERE r.user_id = ? ORDER BY r.status, r.created_at DESC LIMIT ?`, [userId, limit]);
  return rows.map((r) => ({ id: r.id, questionId: r.question_id, reason: r.reason, message: r.message, createdAt: r.created_at, statement: localized(r.statement_i18n, lang) }));
}
