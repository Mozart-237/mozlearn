// Lot c2 : suivi des fiches méthode lues.
import type { SQLiteDatabase } from 'expo-sqlite';
import { enqueueChange } from '../../sync/queue';

export async function loadRead(db: SQLiteDatabase, userId: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ item_id: string }>('SELECT item_id FROM c2_method_done WHERE user_id = ?', [userId]);
  return new Set(rows.map((r) => r.item_id));
}
export async function setRead(db: SQLiteDatabase, userId: string, itemId: string, read: boolean): Promise<void> {
  const now = Date.now();
  const id = `c2md_${userId}_${itemId}`;
  await db.withTransactionAsync(async () => {
    if (read) {
      await db.runAsync(
        `INSERT INTO c2_method_done (id, user_id, item_id, done_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, item_id) DO UPDATE SET updated_at = excluded.updated_at`, [id, userId, itemId, now, now, now]);
      const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM c2_method_done WHERE id = ?', [id]);
      if (row) await enqueueChange(db, 'c2_method_done', id, 'upsert', row, now);
    } else {
      await db.runAsync('DELETE FROM c2_method_done WHERE user_id = ? AND item_id = ?', [userId, itemId]);
      await enqueueChange(db, 'c2_method_done', id, 'delete', null, now);
    }
  });
}
