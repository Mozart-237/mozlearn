// Lot c3 : accès base des outils d'étude.
import type { SQLiteDatabase } from 'expo-sqlite';
import { enqueueChange } from '../../sync/queue';
import type { GlossaryEntry } from './glossary';
import { HISTORY_MAX, type HistoryItem } from './calc';
import { deserialize, type Stroke } from './draw';

const newId = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

async function sync(db: SQLiteDatabase, table: string, id: string, now: number) {
  const row = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  if (row) await enqueueChange(db, table, id, 'upsert', row, now);
}

// ---- historique de la calculatrice
export async function loadHistory(db: SQLiteDatabase, userId: string): Promise<HistoryItem[]> {
  return db.getAllAsync<HistoryItem>('SELECT expr, result FROM c3_calc_history WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?', [userId, HISTORY_MAX]);
}
export async function addHistory(db: SQLiteDatabase, userId: string, item: HistoryItem): Promise<void> {
  const now = Date.now(), id = newId('c3h');
  await db.runAsync('INSERT INTO c3_calc_history (id, user_id, expr, result, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id, userId, item.expr, item.result, now, now]);
  await db.runAsync(`DELETE FROM c3_calc_history WHERE user_id = ? AND id NOT IN (SELECT id FROM c3_calc_history WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)`, [userId, userId, HISTORY_MAX]);
  await sync(db, 'c3_calc_history', id, now);
}
export async function clearHistory(db: SQLiteDatabase, userId: string): Promise<void> {
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM c3_calc_history WHERE user_id = ?', [userId]);
  const now = Date.now();
  await db.runAsync('DELETE FROM c3_calc_history WHERE user_id = ?', [userId]);
  for (const r of rows) await enqueueChange(db, 'c3_calc_history', r.id, 'delete', null, now);
}

// ---- tableaux blancs
export type BoardRow = { id: string; title: string; strokes: Stroke[]; updated_at: number };
export async function listBoards(db: SQLiteDatabase, userId: string): Promise<{ id: string; title: string; updated_at: number }[]> {
  return db.getAllAsync('SELECT id, title, updated_at FROM c3_boards WHERE user_id = ? ORDER BY updated_at DESC', [userId]);
}
export async function getBoard(db: SQLiteDatabase, userId: string, id: string): Promise<BoardRow | null> {
  const r = await db.getFirstAsync<{ id: string; title: string; strokes: string; updated_at: number }>('SELECT * FROM c3_boards WHERE id = ? AND user_id = ?', [id, userId]);
  return r ? { id: r.id, title: r.title, strokes: deserialize(r.strokes), updated_at: r.updated_at } : null;
}
export async function saveBoard(db: SQLiteDatabase, userId: string, id: string | null, title: string, strokesJson: string): Promise<string> {
  const now = Date.now(), bid = id ?? newId('c3b');
  await db.runAsync(
    `INSERT INTO c3_boards (id, user_id, title, strokes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, strokes = excluded.strokes, updated_at = excluded.updated_at WHERE c3_boards.user_id = excluded.user_id`,
    [bid, userId, title, strokesJson, now, now]);
  await sync(db, 'c3_boards', bid, now);
  return bid;
}
export async function deleteRow(db: SQLiteDatabase, userId: string, table: 'c3_boards' | 'c3_equations', id: string): Promise<void> {
  await db.runAsync(`DELETE FROM ${table} WHERE id = ? AND user_id = ?`, [id, userId]);
  await enqueueChange(db, table, id, 'delete', null, Date.now());
}

// ---- équations enregistrées
export type EquationRow = { id: string; title: string; latex: string };
export async function listEquations(db: SQLiteDatabase, userId: string): Promise<EquationRow[]> {
  return db.getAllAsync('SELECT id, title, latex FROM c3_equations WHERE user_id = ? ORDER BY updated_at DESC', [userId]);
}
export async function saveEquation(db: SQLiteDatabase, userId: string, id: string | null, title: string, latex: string): Promise<string> {
  const now = Date.now(), eid = id ?? newId('c3e');
  await db.runAsync(
    `INSERT INTO c3_equations (id, user_id, title, latex, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, latex = excluded.latex, updated_at = excluded.updated_at WHERE c3_equations.user_id = excluded.user_id`,
    [eid, userId, title, latex, now, now]);
  await sync(db, 'c3_equations', eid, now);
  return eid;
}

// ---- préférences (JSON par clé)
export async function getPref<T>(db: SQLiteDatabase, userId: string, key: string, fallback: T): Promise<T> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM c3_prefs WHERE user_id = ? AND key = ?', [userId, key]);
  if (!r) return fallback;
  try { return JSON.parse(r.value) as T; } catch { return fallback; }
}
export async function setPref(db: SQLiteDatabase, userId: string, key: string, value: unknown): Promise<void> {
  const now = Date.now(), id = `c3p_${userId}_${key}`;
  await db.runAsync(
    `INSERT INTO c3_prefs (id, user_id, key, value, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [id, userId, key, JSON.stringify(value), now, now]);
  await sync(db, 'c3_prefs', id, now);
}

// ---- Pomodoro
export async function recordFocus(db: SQLiteDatabase, userId: string, minutes: number, at = Date.now()): Promise<void> {
  const id = newId('c3pm');
  await db.runAsync('INSERT INTO c3_pomodoro (id, user_id, minutes, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id, userId, minutes, at, at, at]);
  await sync(db, 'c3_pomodoro', id, at);
}
export async function focusStats(db: SQLiteDatabase, userId: string, sinceMs: number): Promise<{ sessions: number; minutes: number }> {
  const r = await db.getFirstAsync<{ n: number; m: number | null }>('SELECT COUNT(*) AS n, SUM(minutes) AS m FROM c3_pomodoro WHERE user_id = ? AND completed_at >= ?', [userId, sinceMs]);
  return { sessions: r?.n ?? 0, minutes: r?.m ?? 0 };
}

// ---- glossaire
export async function loadGlossary(db: SQLiteDatabase): Promise<GlossaryEntry[]> {
  const rows = await db.getAllAsync<{ id: string; category: string; term_i18n: string; definition_i18n: string; reviewed: number }>('SELECT id, category, term_i18n, definition_i18n, reviewed FROM c3_glossary');
  return rows.map((r) => ({ id: r.id, category: r.category, term: JSON.parse(r.term_i18n), definition: JSON.parse(r.definition_i18n), reviewed: r.reviewed }));
}
