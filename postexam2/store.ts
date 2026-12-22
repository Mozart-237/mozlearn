// Lot b2 : dépôt générique (CRUD + file de synchro) pour les tables b2_*. Fonctions async prenant `db`.
import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../../db/helpers';
import { getSetting } from '../../db/settings';
import { enqueueChange } from '../../sync/queue';
import { COLS, EXAMPLE_CAREERS } from './schema';

export type Row = Record<string, string | number | null> & { id: string };
export type Fields = Record<string, string | number | null | undefined>;

export async function currentUserId(db: SQLiteDatabase): Promise<string | null> {
  return getSetting(db, 'current_user_id');
}

/** Crée (sans id) ou met à jour (avec id) une ligne ; enregistre le changement pour la synchro. */
export async function saveRow(db: SQLiteDatabase, table: string, userId: string, fields: Fields, id?: string | null): Promise<string> {
  const cols = COLS[table];
  if (!cols) throw new Error(`table inconnue : ${table}`);
  const now = Date.now();
  const keys = cols.filter((c) => fields[c] !== undefined);
  const rid = id ?? newId('b2');
  await db.withTransactionAsync(async () => {
    const exists = id ? await db.getFirstAsync(`SELECT id FROM ${table} WHERE id = ? AND user_id = ?`, [id, userId]) : null;
    if (exists) {
      if (keys.length) await db.runAsync(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ? AND user_id = ?`, [...keys.map((k) => fields[k] ?? null), now, rid, userId]);
    } else {
      await db.runAsync(
        `INSERT INTO ${table} (id, user_id, ${keys.join(', ')}${keys.length ? ', ' : ''}created_at, updated_at) VALUES (?, ?, ${keys.map(() => '?').join(', ')}${keys.length ? ', ' : ''}?, ?)`,
        [rid, userId, ...keys.map((k) => fields[k] ?? null), now, now],
      );
    }
    const row = await db.getFirstAsync<Row>(`SELECT * FROM ${table} WHERE id = ?`, [rid]);
    await enqueueChange(db, table, rid, 'upsert', row as never, now);
  });
  return rid;
}

export async function deleteRow(db: SQLiteDatabase, table: string, userId: string, id: string): Promise<void> {
  if (!COLS[table]) throw new Error(`table inconnue : ${table}`);
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM ${table} WHERE id = ? AND user_id = ?`, [id, userId]);
    await enqueueChange(db, table, id, 'delete', null, now);
  });
}

/** `order` est une constante du code (jamais une saisie). */
export async function listRows(db: SQLiteDatabase, table: string, userId: string, order = 'created_at DESC', where = '', params: (string | number)[] = []): Promise<Row[]> {
  if (!COLS[table]) throw new Error(`table inconnue : ${table}`);
  return db.getAllAsync<Row>(`SELECT * FROM ${table} WHERE user_id = ?${where ? ` AND ${where}` : ''} ORDER BY ${order}`, [userId, ...params]);
}

// ---------------- Listes de tâches (modèles + éléments perso) ----------------
export async function ensureTemplate(db: SQLiteDatabase, userId: string, listId: string, keys: readonly string[]): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < keys.length; i++) {
      await db.runAsync(
        `INSERT OR IGNORE INTO b2_tasks (id, user_id, list_id, tpl_key, label, done, position, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, 0, ?, ?, ?)`,
        [`b2t_${userId}_${listId}_${keys[i]}`, userId, listId, keys[i], i, now, now],
      );
    }
  });
}

export async function loadTasks(db: SQLiteDatabase, userId: string, listId: string): Promise<Row[]> {
  return db.getAllAsync<Row>('SELECT * FROM b2_tasks WHERE user_id = ? AND list_id = ? ORDER BY position, created_at', [userId, listId]);
}

export async function setTaskDone(db: SQLiteDatabase, userId: string, id: string, done: boolean): Promise<void> {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE b2_tasks SET done = ?, updated_at = ? WHERE id = ? AND user_id = ?', [done ? 1 : 0, now, id, userId]);
    const row = await db.getFirstAsync<Row>('SELECT * FROM b2_tasks WHERE id = ?', [id]);
    if (row) await enqueueChange(db, 'b2_tasks', id, 'upsert', row as never, now);
  });
}

export async function addTask(db: SQLiteDatabase, userId: string, listId: string, label: string, dueDate?: string | null): Promise<string> {
  return saveRow(db, 'b2_tasks', userId, { list_id: listId, label: label.trim(), done: 0, due_date: dueDate ?? null, position: 1000 + Date.now() % 100000 });
}

// ---------------- Rappels (table `reminders` du socle) ----------------
export async function setReminder(db: SQLiteDatabase, userId: string, kind: string, hour: number, minute: number, enabled: boolean): Promise<void> {
  await db.runAsync(
    `INSERT INTO reminders (id, user_id, kind, hour, minute, days_mask, enabled) VALUES (?, ?, ?, ?, ?, 127, ?)
     ON CONFLICT(id) DO UPDATE SET hour = excluded.hour, minute = excluded.minute, enabled = excluded.enabled`,
    [`b2_rem_${kind}_${userId}`, userId, kind, hour, minute, enabled ? 1 : 0],
  );
}

export async function getReminder(db: SQLiteDatabase, userId: string, kind: string): Promise<{ hour: number; minute: number; enabled: boolean } | null> {
  const r = await db.getFirstAsync<{ hour: number; minute: number; enabled: number }>('SELECT hour, minute, enabled FROM reminders WHERE id = ?', [`b2_rem_${kind}_${userId}`]);
  return r ? { hour: r.hour, minute: r.minute, enabled: r.enabled === 1 } : null;
}

// ---------------- Données de départ (fiches métiers d'exemple, sans chiffre) ----------------
export async function seedB2(db: SQLiteDatabase, now: number): Promise<void> {
  for (const key of EXAMPLE_CAREERS) {
    await db.runAsync(
      `INSERT INTO b2_careers (id, user_id, tpl_key, title, example, created_at, updated_at) VALUES (?, NULL, ?, ?, 1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET tpl_key = excluded.tpl_key, title = excluded.title, example = 1, updated_at = excluded.updated_at`,
      [`b2_ex_${key}`, key, key, now, now],
    );
  }
}
