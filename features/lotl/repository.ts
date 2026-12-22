import type { SQLiteDatabase } from 'expo-sqlite';
import type { Lang } from '../../i18n';
import { localized, newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { categorizeAnswer, summarizeCategories, type ErrorCategory } from '../scoring/errors';
import { parseFields, validateFee, validatePhys, type DocFields, type DocKind, type FeeInput, type PhysEntry, L_SUBJECTS } from './logic';

export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const u = await getSetting(db, 'current_user_id');
  if (!u) throw new Error('no_user');
  return u;
}

// ---------- Matières : programme présent en base + packs en ligne ----------
export type SubjectView = { id: string; subjects: string[]; topics: string[]; packs: number };
export async function subjectOverview(db: SQLiteDatabase, lang: Lang): Promise<SubjectView[]> {
  const out: SubjectView[] = [];
  for (const s of L_SUBJECTS) {
    const ph = s.codes.map(() => '?').join(',');
    const subs = await db.getAllAsync<{ id: string; name_i18n: string }>(`SELECT id, name_i18n FROM subjects WHERE code IN (${ph}) ORDER BY position`, s.codes);
    const ids = subs.map((x) => x.id);
    let topics: string[] = []; let packs = 0;
    if (ids.length) {
      const ip = ids.map(() => '?').join(',');
      const tr = await db.getAllAsync<{ name_i18n: string }>(`SELECT name_i18n FROM topics WHERE subject_id IN (${ip}) ORDER BY position`, ids);
      topics = tr.map((r) => localized(r.name_i18n, lang));
      const pr = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM content_packs WHERE scope = 'subject' AND scope_id IN (${ip})`, ids);
      packs = pr?.n ?? 0;
    }
    out.push({ id: s.id, subjects: subs.map((x) => localized(x.name_i18n, lang)), topics, packs });
  }
  return out;
}

// ---------- Documents ----------
export async function getDraft(db: SQLiteDatabase, userId: string, kind: DocKind): Promise<DocFields> {
  const r = await db.getFirstAsync<{ fields: string }>('SELECT fields FROM l_doc_drafts WHERE user_id = ? AND kind = ?', [userId, kind]);
  return parseFields(r?.fields ?? null);
}
export async function saveDraft(db: SQLiteDatabase, userId: string, kind: DocKind, fields: DocFields, now = Date.now()): Promise<void> {
  const clean = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v).slice(0, 2000)]));
  await db.runAsync(
    `INSERT INTO l_doc_drafts (id, user_id, kind, fields, updated_at) VALUES (?,?,?,?,?)
     ON CONFLICT(user_id, kind) DO UPDATE SET fields = excluded.fields, updated_at = excluded.updated_at`,
    [newId('ld'), userId, kind, JSON.stringify(clean), now]);
}

// ---------- Frais ----------
export type FeeRow = { id: string; examLabel: string; amountText: string | null; channel: string | null; reference: string | null; paidOn: string | null; receiptKept: boolean };
export async function addFee(db: SQLiteDatabase, userId: string, i: FeeInput, now = Date.now()): Promise<{ ok: true; id: string } | { ok: false; reason: 'exam' | 'date' }> {
  const v = validateFee(i); if (v !== 'ok') return { ok: false, reason: v };
  const id = newId('lf');
  await db.runAsync('INSERT INTO l_fee_notes (id, user_id, exam_label, amount_text, channel, reference, paid_on, receipt_kept, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [id, userId, i.examLabel.trim(), i.amountText?.trim().slice(0, 60) || null, i.channel?.trim().slice(0, 60) || null, i.reference?.trim().slice(0, 80) || null, i.paidOn || null, i.receiptKept ? 1 : 0, now, now]);
  return { ok: true, id };
}
export async function listFees(db: SQLiteDatabase, userId: string): Promise<FeeRow[]> {
  const rows = await db.getAllAsync<{ id: string; exam_label: string; amount_text: string | null; channel: string | null; reference: string | null; paid_on: string | null; receipt_kept: number }>('SELECT * FROM l_fee_notes WHERE user_id = ? ORDER BY created_at DESC, rowid DESC', [userId]);
  return rows.map((r) => ({ id: r.id, examLabel: r.exam_label, amountText: r.amount_text, channel: r.channel, reference: r.reference, paidOn: r.paid_on, receiptKept: r.receipt_kept === 1 }));
}
export async function toggleReceipt(db: SQLiteDatabase, userId: string, id: string, now = Date.now()): Promise<void> {
  await db.runAsync('UPDATE l_fee_notes SET receipt_kept = 1 - receipt_kept, updated_at = ? WHERE id = ? AND user_id = ?', [now, id, userId]);
}
export async function deleteFee(db: SQLiteDatabase, userId: string, id: string): Promise<void> { await db.runAsync('DELETE FROM l_fee_notes WHERE id = ? AND user_id = ?', [id, userId]); }

// ---------- Préparation physique ----------
export async function addPhys(db: SQLiteDatabase, userId: string, i: PhysEntry & { note?: string }, now = Date.now()): Promise<{ ok: true } | { ok: false; reason: 'test' | 'value' | 'unit' | 'date' }> {
  const v = validatePhys(i); if (v !== 'ok') return { ok: false, reason: v };
  await db.runAsync('INSERT INTO l_physical_log (id, user_id, test_label, value, unit, better, note, done_on, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [newId('lp'), userId, i.testLabel.trim(), i.value, i.unit.trim(), i.better, i.note?.trim().slice(0, 200) || null, i.doneOn, now]);
  return { ok: true };
}
export async function listPhys(db: SQLiteDatabase, userId: string): Promise<(PhysEntry & { id: string; note: string | null })[]> {
  const rows = await db.getAllAsync<{ id: string; test_label: string; value: number; unit: string; better: 'higher' | 'lower'; note: string | null; done_on: string }>('SELECT * FROM l_physical_log WHERE user_id = ? ORDER BY done_on DESC, rowid DESC', [userId]);
  return rows.map((r) => ({ id: r.id, testLabel: r.test_label, value: r.value, unit: r.unit, better: r.better, note: r.note, doneOn: r.done_on }));
}
export async function deletePhys(db: SQLiteDatabase, userId: string, id: string): Promise<void> { await db.runAsync('DELETE FROM l_physical_log WHERE id = ? AND user_id = ?', [id, userId]); }

// ---------- Typologie des erreurs ----------
export type ClassifiedError = { answerId: string; topicId: string; topicName: string; category: ErrorCategory; overridden: boolean };
/** Classe les erreurs des tentatives existantes. Temps attendu = limite de la question ; sans limite ni temps mesuré, seule la maîtrise du thème départage lacune et étourderie. Sans maîtrise connue : non classée. */
export async function classifyUserErrors(db: SQLiteDatabase, userId: string, lang: Lang, limit = 500): Promise<{ items: ClassifiedError[]; summary: Record<ErrorCategory, number>; unclassified: number }> {
  const rows = await db.getAllAsync<{ id: string; topic_id: string; topic_name: string; is_correct: number | null; answer: string | null; time_ms: number | null; limit_sec: number | null; mastery: number | null; cat: ErrorCategory | null }>(
    `SELECT aa.id, q.topic_id, t.name_i18n AS topic_name, aa.is_correct, aa.answer, aa.time_ms, q.time_limit_sec AS limit_sec, ts.mastery, ov.category AS cat
     FROM attempt_answers aa JOIN attempts a ON a.id = aa.attempt_id JOIN questions q ON q.id = aa.question_id JOIN topics t ON t.id = q.topic_id
     LEFT JOIN topic_stats ts ON ts.user_id = a.user_id AND ts.topic_id = q.topic_id
     LEFT JOIN l_error_override ov ON ov.user_id = a.user_id AND ov.answer_id = aa.id
     WHERE a.user_id = ? AND aa.is_correct = 0 ORDER BY aa.answered_at DESC LIMIT ?`, [userId, limit]);
  const items: ClassifiedError[] = []; let unclassified = 0;
  for (const r of rows) {
    const auto = categorizeAnswer({ answerId: r.id, topicId: r.topic_id, isCorrect: r.is_correct === null ? null : r.is_correct === 1, blank: r.answer === null || r.answer === '', timeMs: r.time_ms, expectedMs: r.limit_sec ? r.limit_sec * 1000 : null, topicMastery: r.mastery });
    const category = r.cat ?? auto;
    if (!category) { unclassified += 1; continue; }
    items.push({ answerId: r.id, topicId: r.topic_id, topicName: localized(r.topic_name, lang), category, overridden: r.cat !== null });
  }
  return { items, summary: summarizeCategories(items.map((i) => i.category)), unclassified };
}
export async function setOverride(db: SQLiteDatabase, userId: string, answerId: string, category: ErrorCategory | null, now = Date.now()): Promise<void> {
  if (category === null) { await db.runAsync('DELETE FROM l_error_override WHERE user_id = ? AND answer_id = ?', [userId, answerId]); return; }
  await db.runAsync('INSERT INTO l_error_override (user_id, answer_id, category, updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id, answer_id) DO UPDATE SET category = excluded.category, updated_at = excluded.updated_at', [userId, answerId, category, now]);
}
