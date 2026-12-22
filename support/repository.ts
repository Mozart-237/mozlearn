import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { anonymize, bugReportText, validateTicket, type LogLine, type TicketInput } from './logic';
import type { SupportTransport } from './transport';

export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const u = await getSetting(db, 'current_user_id');
  if (!u) throw new Error('no_user');
  return u;
}
const MAX_LOG = 200;

/** Journal local anonymisé (jamais envoyé automatiquement). Conserve les 200 dernières lignes. */
export async function logEvent(db: SQLiteDatabase, userId: string, level: 'info' | 'warn' | 'error', area: string, message: string, now = Date.now()): Promise<void> {
  await db.runAsync('INSERT INTO j2_bug_log (id, user_id, level, area, message, created_at) VALUES (?,?,?,?,?,?)', [newId('jbl'), userId, level, area.slice(0, 40), anonymize(message, userId).slice(0, 400), now]);
  await db.runAsync('DELETE FROM j2_bug_log WHERE user_id = ? AND id NOT IN (SELECT id FROM j2_bug_log WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)', [userId, userId, MAX_LOG]);
}
export async function recentLog(db: SQLiteDatabase, userId: string, limit = 50): Promise<LogLine[]> {
  const rows = await db.getAllAsync<{ level: string; area: string; message: string; created_at: number }>('SELECT level, area, message, created_at FROM j2_bug_log WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?', [userId, limit]);
  return rows.reverse().map((r) => ({ level: r.level, area: r.area, message: r.message, createdAt: r.created_at }));
}
export async function clearLog(db: SQLiteDatabase, userId: string): Promise<void> { await db.runAsync('DELETE FROM j2_bug_log WHERE user_id = ?', [userId]); }

export async function dbSizeBytes(db: SQLiteDatabase): Promise<number | null> {
  try {
    const a = await db.getFirstAsync<{ page_count: number }>('PRAGMA page_count'); const b = await db.getFirstAsync<{ page_size: number }>('PRAGMA page_size');
    return a && b ? a.page_count * b.page_size : null;
  } catch { return null; }
}

export type TicketRow = { id: string; category: string; subject: string; body: string; status: 'queued' | 'sent' | 'failed'; simulated: boolean; externalRef: string | null; attachLog: boolean; createdAt: number };
export async function createTicket(db: SQLiteDatabase, userId: string, i: TicketInput & { attachLog?: boolean }, now = Date.now()): Promise<{ ok: true; id: string } | { ok: false; reason: 'category' | 'subject' | 'body' }> {
  const v = validateTicket(i);
  if (v !== 'ok') return { ok: false, reason: v };
  const id = newId('jt2');
  await db.runAsync("INSERT INTO j2_tickets (id, user_id, category, subject, body, attach_log, status, created_at, updated_at) VALUES (?,?,?,?,?,?, 'queued', ?, ?)", [id, userId, i.category, i.subject.trim(), i.body.trim(), i.attachLog ? 1 : 0, now, now]);
  return { ok: true, id };
}
export async function listTickets(db: SQLiteDatabase, userId: string): Promise<TicketRow[]> {
  const rows = await db.getAllAsync<{ id: string; category: string; subject: string; body: string; status: 'queued' | 'sent' | 'failed'; simulated: number; external_ref: string | null; attach_log: number; created_at: number }>('SELECT * FROM j2_tickets WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  return rows.map((r) => ({ id: r.id, category: r.category, subject: r.subject, body: r.body, status: r.status, simulated: r.simulated === 1, externalRef: r.external_ref, attachLog: r.attach_log === 1, createdAt: r.created_at }));
}
/** Vide la file : un ticket reste « en file » tant que le transport ne l'a pas accepté (simulation, hors ligne ou erreur). */
export async function flushTickets(db: SQLiteDatabase, userId: string, transport: SupportTransport, online: boolean, now = Date.now()): Promise<{ sent: number; pending: number; simulated: boolean }> {
  const queued = (await listTickets(db, userId)).filter((t) => t.status === 'queued');
  let sent = 0;
  if (online) {
    const report = await recentLog(db, userId, 50);
    for (const t of queued) {
      try {
        const r = await transport.submitTicket({ id: t.id, category: t.category, subject: t.subject, body: t.body, report: t.attachLog ? bugReportText('', report, userId) : null });
        await db.runAsync('UPDATE j2_tickets SET attempts = attempts + 1, simulated = ?, updated_at = ?, status = ?, external_ref = ? WHERE id = ?', [r.simulated ? 1 : 0, now, r.accepted ? 'sent' : 'queued', r.ref, t.id]);
        if (r.accepted) sent += 1;
      } catch { await db.runAsync('UPDATE j2_tickets SET attempts = attempts + 1, updated_at = ? WHERE id = ?', [now, t.id]); }
    }
  }
  return { sent, pending: queued.length - sent, simulated: transport.simulated };
}
export async function deleteTicket(db: SQLiteDatabase, userId: string, id: string): Promise<void> {
  await db.runAsync("DELETE FROM j2_tickets WHERE id = ? AND user_id = ? AND status = 'queued'", [id, userId]);
}
