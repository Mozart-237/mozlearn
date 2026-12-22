import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting } from '../../db/settings';
import { newId } from '../../db/helpers';
import { CATEGORIES, DEFAULT_ENABLED, DEFAULT_SETTINGS, categoryOf, clampCap, clampHour, dayKey, decide, dueReminders, milestoneOf, type Candidate, type Category, type NRow, type Reminder, type Settings } from './logic';

export async function requireUser(db: SQLiteDatabase): Promise<string> {
  const u = await getSetting(db, 'current_user_id');
  if (!u) throw new Error('no_user');
  return u;
}

export async function loadSettings(db: SQLiteDatabase, userId: string): Promise<Settings> {
  const r = await db.getFirstAsync<{ quiet_enabled: number; quiet_start: number; quiet_end: number; daily_cap: number }>('SELECT * FROM j_notify_settings WHERE user_id = ?', [userId]);
  return r ? { quietEnabled: r.quiet_enabled === 1, quietStart: r.quiet_start, quietEnd: r.quiet_end, dailyCap: r.daily_cap } : { ...DEFAULT_SETTINGS };
}
export async function saveSettings(db: SQLiteDatabase, userId: string, s: Settings, now = Date.now()): Promise<void> {
  await db.runAsync(
    `INSERT INTO j_notify_settings (user_id, quiet_enabled, quiet_start, quiet_end, daily_cap, updated_at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(user_id) DO UPDATE SET quiet_enabled = excluded.quiet_enabled, quiet_start = excluded.quiet_start, quiet_end = excluded.quiet_end, daily_cap = excluded.daily_cap, updated_at = excluded.updated_at`,
    [userId, s.quietEnabled ? 1 : 0, clampHour(s.quietStart), clampHour(s.quietEnd), clampCap(s.dailyCap), now]);
}
export async function loadPrefs(db: SQLiteDatabase, userId: string): Promise<Record<Category, boolean>> {
  const rows = await db.getAllAsync<{ category: string; enabled: number }>('SELECT category, enabled FROM j_notify_prefs WHERE user_id = ?', [userId]);
  const out = { ...DEFAULT_ENABLED };
  for (const r of rows) if ((CATEGORIES as readonly string[]).includes(r.category)) out[r.category as Category] = r.enabled === 1;
  return out;
}
export async function setPref(db: SQLiteDatabase, userId: string, cat: Category, on: boolean): Promise<void> {
  await db.runAsync('INSERT INTO j_notify_prefs (user_id, category, enabled) VALUES (?,?,?) ON CONFLICT(user_id, category) DO UPDATE SET enabled = excluded.enabled', [userId, cat, on ? 1 : 0]);
}

export async function listNotifications(db: SQLiteDatabase, userId: string, limit = 200): Promise<NRow[]> {
  const rows = await db.getAllAsync<{ id: string; kind: string; title: string; body: string | null; data: string | null; read_at: number | null; created_at: number }>(
    'SELECT id, kind, title, body, data, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, data: r.data, readAt: r.read_at, createdAt: r.created_at }));
}
export async function unreadCount(db: SQLiteDatabase, userId: string): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL', [userId]);
  return r?.n ?? 0;
}
export async function markRead(db: SQLiteDatabase, userId: string, ids: string[], now = Date.now()): Promise<void> {
  for (const id of ids) await db.runAsync('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL', [now, id, userId]);
}
export async function markAllRead(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<number> {
  return (await db.runAsync('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', [now, userId])).changes;
}
export async function deleteNotification(db: SQLiteDatabase, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM notifications WHERE id = ? AND user_id = ?', [id, userId]);
}

/** Nombre de notifications générées par ce lot aujourd'hui (jn_*), pour le plafond anti-spam. */
export async function sentToday(db: SQLiteDatabase, userId: string, now: number): Promise<number> {
  const d = new Date(now); const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const r = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND id LIKE 'jn\\_%' ESCAPE '\\' AND created_at >= ?", [userId, start]);
  return r?.n ?? 0;
}

/** Crée localement les rappels dus (étude, série, félicitations de série si activées). Idempotent par jour. Retourne le nombre créé. */
export async function generateLocal(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<number> {
  const settings = await loadSettings(db, userId); const prefs = await loadPrefs(db, userId);
  const rems = (await db.getAllAsync<{ id: string; kind: string; hour: number; minute: number; days_mask: number; enabled: number }>('SELECT * FROM reminders WHERE user_id = ?', [userId]))
    .map<Reminder>((r) => ({ id: r.id, kind: r.kind, hour: r.hour, minute: r.minute, daysMask: r.days_mask, enabled: r.enabled === 1 }));
  const st = await db.getFirstAsync<{ current: number; last_day: string | null }>('SELECT current, last_day FROM user_streaks WHERE user_id = ?', [userId]);
  const cands: Candidate[] = dueReminders(rems, st ? { current: st.current, lastDay: st.last_day } : null, userId, now);
  const today = dayKey(now);
  const extra: { id: string; cat: Category; kind: string; data: Record<string, unknown> }[] = [];
  if (st && st.last_day === today && milestoneOf(st.current)) extra.push({ id: `jn_motiv_${userId}_${today}`, cat: 'motivation', kind: 'motivation', data: { current: st.current } });
  const all = [...cands.map((c) => ({ id: c.id, cat: c.kind as Category, kind: c.kind, data: c.data })), ...extra];
  let created = 0; let count = await sentToday(db, userId, now);
  for (const c of all) {
    if (await db.getFirstAsync('SELECT 1 FROM notifications WHERE id = ?', [c.id])) continue;
    if (decide(c.cat, prefs, settings, new Date(now).getHours(), count) !== 'send') continue;
    const r = await db.runAsync('INSERT OR IGNORE INTO notifications (id, user_id, kind, title, body, data, created_at) VALUES (?,?,?,?,?,?,?)',
      [c.id, userId, c.kind, `j:${c.kind}`, null, JSON.stringify(c.data), now]);
    created += r.changes; count += r.changes;
  }
  return created;
}

/** Test d'envoi système : toujours bloqué (adaptateur indisponible). Journalisé pour l'affichage honnête. */
export async function logBlockedPush(db: SQLiteDatabase, userId: string, channel: string, notificationId: string | null, now = Date.now()): Promise<void> {
  await db.runAsync("INSERT INTO j_push_log (id, user_id, channel, notification_id, blocked, reason, created_at) VALUES (?,?,?,?,1,'adapter_unavailable',?)", [newId('jpl'), userId, channel, notificationId, now]);
}
export const categoryForRow = (r: { kind: string }) => categoryOf(r.kind);
