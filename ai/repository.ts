import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import type { AiNotice, AiResponse } from './transport';
import type { SourceRef } from './guard';

export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const id = await getSetting(db, 'current_user_id');
  if (!id) throw new Error('no_user');
  return id;
}

// ---------- Journal d'audit local ----------
export type AuditEvent = 'question' | 'input_refused' | 'answer_local' | 'answer_remote' | 'output_blocked' | 'quota_exhausted' | 'cache_hit' | 'offline_fallback' | 'report' | 'import' | 'approve' | 'reject';
export type AuditRow = { id: string; event: AuditEvent; detail: string; createdAt: number; conversationId: string | null };
export async function audit(db: SQLiteDatabase, userId: string, event: AuditEvent, detail: Record<string, unknown>, conversationId: string | null = null, now = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO e_ai_audit (id, user_id, conversation_id, event, detail, created_at) VALUES (?,?,?,?,?,?)', [newId('aud'), userId, conversationId, event, JSON.stringify(detail), now]);
}
export async function listAudit(db: SQLiteDatabase, limit = 100): Promise<AuditRow[]> {
  const userId = await requireUser(db);
  const rows = await db.getAllAsync<{ id: string; event: string; detail: string | null; created_at: number; conversation_id: string | null }>(
    'SELECT id, event, detail, created_at, conversation_id FROM e_ai_audit WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?', [userId, limit]);
  return rows.map((r) => ({ id: r.id, event: r.event as AuditEvent, detail: r.detail ?? '{}', createdAt: r.created_at, conversationId: r.conversation_id }));
}

// ---------- Conversations ----------
export async function startConversation(db: SQLiteDatabase, userId: string, title: string, context: { kind: string; id: string } | null, now = Date.now()): Promise<string> {
  const id = newId('aic');
  await db.runAsync('INSERT INTO ai_conversations (id, user_id, context_kind, context_id, title, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [id, userId, context?.kind ?? null, context?.id ?? null, title.slice(0, 80), now, now]);
  return id;
}
export type StoredMessage = { id: string; role: 'user' | 'assistant'; content: string; createdAt: number; mode: 'local' | 'remote' | 'refusal' | null; aiGenerated: boolean; model: string | null; sources: SourceRef[]; notices: AiNotice[]; cached: boolean; reported: boolean };
export async function addMessage(db: SQLiteDatabase, conversationId: string, role: 'user' | 'assistant', content: string, meta: { mode: 'local' | 'remote' | 'refusal'; aiGenerated: boolean; model: string | null; sources: SourceRef[]; notices: AiNotice[]; cached: boolean } | null, now = Date.now()): Promise<string> {
  const id = newId('aim');
  await db.runAsync('INSERT INTO ai_messages (id, conversation_id, role, content, created_at) VALUES (?,?,?,?,?)', [id, conversationId, role, content, now]);
  if (meta) await db.runAsync('INSERT INTO e_ai_msg_meta (message_id, mode, ai_generated, model, sources, notices, cached, created_at) VALUES (?,?,?,?,?,?,?,?)', [id, meta.mode, meta.aiGenerated ? 1 : 0, meta.model, JSON.stringify(meta.sources), JSON.stringify(meta.notices), meta.cached ? 1 : 0, now]);
  await db.runAsync('UPDATE ai_conversations SET updated_at = ? WHERE id = ?', [now, conversationId]);
  return id;
}
function parseArr<T>(s: string | null): T[] { try { const v = JSON.parse(s ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
export async function listMessages(db: SQLiteDatabase, conversationId: string): Promise<StoredMessage[]> {
  const rows = await db.getAllAsync<{ id: string; role: string; content: string; created_at: number; mode: string | null; ai_generated: number | null; model: string | null; sources: string | null; notices: string | null; cached: number | null; rep: number }>(
    `SELECT m.id, m.role, m.content, m.created_at, x.mode, x.ai_generated, x.model, x.sources, x.notices, x.cached,
            (SELECT COUNT(*) FROM e_ai_reports r WHERE r.message_id = m.id) AS rep
       FROM ai_messages m LEFT JOIN e_ai_msg_meta x ON x.message_id = m.id
      WHERE m.conversation_id = ? AND m.role IN ('user','assistant') ORDER BY m.created_at, m.rowid`, [conversationId]);
  return rows.map((r) => ({ id: r.id, role: r.role as 'user' | 'assistant', content: r.content, createdAt: r.created_at, mode: (r.mode as StoredMessage['mode']) ?? null, aiGenerated: r.ai_generated === 1, model: r.model, sources: parseArr<SourceRef>(r.sources), notices: parseArr<AiNotice>(r.notices), cached: r.cached === 1, reported: r.rep > 0 }));
}
export async function latestConversation(db: SQLiteDatabase): Promise<string | null> {
  const userId = await requireUser(db);
  const r = await db.getFirstAsync<{ id: string }>('SELECT id FROM ai_conversations WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT 1', [userId]);
  return r?.id ?? null;
}
export async function clearConversation(db: SQLiteDatabase, conversationId: string): Promise<void> {
  const userId = await requireUser(db);
  await db.runAsync('DELETE FROM ai_conversations WHERE id = ? AND user_id = ?', [conversationId, userId]);
}

// ---------- Cache de réponses (clé normalisée) ----------
export async function cacheGet(db: SQLiteDatabase, key: string, ttlDays: number, now = Date.now()): Promise<AiResponse | null> {
  const r = await db.getFirstAsync<{ response: string; created_at: number }>('SELECT response, created_at FROM e_ai_cache WHERE cache_key = ?', [key]);
  if (!r) return null;
  if (now - r.created_at > ttlDays * 86400000) { await db.runAsync('DELETE FROM e_ai_cache WHERE cache_key = ?', [key]); return null; }
  await db.runAsync('UPDATE e_ai_cache SET hits = hits + 1 WHERE cache_key = ?', [key]);
  try { return JSON.parse(r.response) as AiResponse; } catch { return null; }
}
export async function cachePut(db: SQLiteDatabase, key: string, resp: AiResponse, max: number, now = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO e_ai_cache (cache_key, response, hits, created_at) VALUES (?,?,0,?) ON CONFLICT(cache_key) DO UPDATE SET response = excluded.response, created_at = excluded.created_at', [key, JSON.stringify(resp), now]);
  await db.runAsync('DELETE FROM e_ai_cache WHERE cache_key NOT IN (SELECT cache_key FROM e_ai_cache ORDER BY created_at DESC, rowid DESC LIMIT ?)', [max]);
}
export async function cacheClear(db: SQLiteDatabase): Promise<void> { await db.runAsync('DELETE FROM e_ai_cache'); }

// ---------- Signalement ----------
export type ReportReason = 'wrong' | 'biased' | 'inappropriate' | 'no_source' | 'other';
export const REPORT_REASONS: ReportReason[] = ['wrong', 'biased', 'inappropriate', 'no_source', 'other'];
export async function reportMessage(db: SQLiteDatabase, messageId: string, reason: ReportReason, note: string, now = Date.now()): Promise<string> {
  if (!REPORT_REASONS.includes(reason)) throw new Error('bad_reason');
  const userId = await requireUser(db);
  const own = await db.getFirstAsync('SELECT m.id FROM ai_messages m JOIN ai_conversations c ON c.id = m.conversation_id WHERE m.id = ? AND c.user_id = ? AND m.role = ?', [messageId, userId, 'assistant']);
  if (!own) throw new Error('not_found');
  const dup = await db.getFirstAsync<{ id: string }>('SELECT id FROM e_ai_reports WHERE message_id = ? AND user_id = ?', [messageId, userId]);
  if (dup) return dup.id;
  const id = newId('rep');
  await db.runAsync('INSERT INTO e_ai_reports (id, user_id, message_id, reason, note, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', [id, userId, messageId, reason, note.trim().slice(0, 500), 'open', now, now]);
  await enqueueChange(db, 'e_ai_reports', id, 'upsert', { id, message_id: messageId, reason, note: note.trim().slice(0, 500), created_at: now }, now);
  await audit(db, userId, 'report', { messageId, reason }, null, now);
  return id;
}
export async function countReports(db: SQLiteDatabase): Promise<number> {
  const userId = await requireUser(db);
  return (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM e_ai_reports WHERE user_id = ?', [userId]))?.n ?? 0;
}
