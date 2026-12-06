import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '../db/helpers';
import { getSetting, setSetting } from '../db/settings';
import { MAX_ATTEMPTS, backoffMs } from './backoff';
import type { JsonRecord, PushOp, SyncOp } from './types';

type QueueRow = {
  id: number;
  entity: string;
  entity_id: string;
  op: string;
  payload: string | null;
  created_at: number;
  attempts: number;
};

export type QueueItem = { id: number; attempts: number; push: PushOp };

// Identifiant propre à ce téléphone, créé une seule fois
export async function getDeviceId(db: SQLiteDatabase): Promise<string> {
  let id = await getSetting(db, 'device_id');
  if (!id) {
    id = newId('dev');
    await setSetting(db, 'device_id', id);
  }
  return id;
}

// À appeler dans la même transaction que l'écriture locale.
// payload = l'enregistrement COMPLET (pas seulement les champs modifiés).
export async function enqueueChange(
  db: SQLiteDatabase,
  entity: string,
  entityId: string,
  op: SyncOp,
  payload: JsonRecord | null,
  now: number = Date.now(),
  delayMs: number = 0,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO sync_queue (entity, entity_id, op, payload, created_at, attempts, next_attempt_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [entity, entityId, op, payload ? JSON.stringify(payload) : null, now, now + delayMs],
  );
}

// Si une même donnée a été modifiée dix fois hors ligne, on n'envoie que la dernière version
export async function compactQueue(db: SQLiteDatabase): Promise<void> {
  await db.runAsync(
    `DELETE FROM sync_queue
     WHERE attempts < ?
       AND id NOT IN (SELECT MAX(id) FROM sync_queue GROUP BY entity, entity_id)`,
    [MAX_ATTEMPTS],
  );
}

function parsePayload(value: string | null): JsonRecord | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as JsonRecord;
  } catch {
    return null;
  }
}

export async function takeDueBatch(
  db: SQLiteDatabase,
  deviceId: string,
  limit: number,
  now: number,
): Promise<QueueItem[]> {
  const rows = await db.getAllAsync<QueueRow>(
    `SELECT id, entity, entity_id, op, payload, created_at, attempts
     FROM sync_queue
     WHERE attempts < ? AND next_attempt_at <= ?
     ORDER BY id LIMIT ?`,
    [MAX_ATTEMPTS, now, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    attempts: r.attempts,
    push: {
      opId: `${deviceId}:${r.id}`,
      entity: r.entity,
      entityId: r.entity_id,
      op: r.op as SyncOp,
      payload: parsePayload(r.payload),
      clientTime: r.created_at,
    },
  }));
}

export async function markDone(db: SQLiteDatabase, ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [id]);
    }
  });
}

export async function markFailed(
  db: SQLiteDatabase,
  items: QueueItem[],
  error: string,
  now: number,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      const attempts = item.attempts + 1;
      await db.runAsync(
        'UPDATE sync_queue SET attempts = ?, next_attempt_at = ?, last_error = ? WHERE id = ?',
        [attempts, now + backoffMs(attempts), error.slice(0, 300), item.id],
      );
    }
  });
}

// Refus définitif du serveur : on arrête de réessayer, on garde la trace
export async function markRejected(
  db: SQLiteDatabase,
  id: number,
  reason: string,
): Promise<void> {
  await db.runAsync('UPDATE sync_queue SET attempts = ?, last_error = ? WHERE id = ?', [
    MAX_ATTEMPTS,
    reason.slice(0, 300),
    id,
  ]);
}

export async function countPending(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM sync_queue WHERE attempts < ?',
    [MAX_ATTEMPTS],
  );
  return row?.n ?? 0;
}

export async function hasPendingFor(
  db: SQLiteDatabase,
  entity: string,
  entityId: string,
): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM sync_queue WHERE entity = ? AND entity_id = ? AND attempts < ?',
    [entity, entityId, MAX_ATTEMPTS],
  );
  return (row?.n ?? 0) > 0;
  }
