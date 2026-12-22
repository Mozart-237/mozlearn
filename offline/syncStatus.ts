// Rapport d'état de synchronisation et file d'actions en attente (lecture seule sur sync/*).
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting } from '../../db/settings';
import { MAX_ATTEMPTS } from '../../sync/backoff';
import { estimateBytes } from './mode';

export type PendingAction = {
  id: number;
  entity: string;
  entityId: string;
  op: string;
  createdAt: number;
  attempts: number;
  lastError: string | null;
  nextAttemptAt: number;
  /** bloquée : trop de tentatives, ne repartira pas seule */
  stuck: boolean;
  approxBytes: number;
};

export type SyncStatusReport = {
  pending: number;
  stuck: number;
  lastSyncAt: number | null;
  oldestPendingAt: number | null;
  approxUploadBytes: number;
  byEntity: { entity: string; count: number }[];
  items: PendingAction[];
};

export async function loadSyncStatus(db: SQLiteDatabase, limit = 50): Promise<SyncStatusReport> {
  const rows = await db.getAllAsync<{ id: number; entity: string; entity_id: string; op: string; payload: string | null; created_at: number; attempts: number; last_error: string | null; next_attempt_at: number }>(
    'SELECT id, entity, entity_id, op, payload, created_at, attempts, last_error, next_attempt_at FROM sync_queue ORDER BY created_at LIMIT ?',
    [limit],
  );
  const total = await db.getFirstAsync<{ n: number; stuck: number; oldest: number | null }>(
    'SELECT COUNT(*) AS n, SUM(CASE WHEN attempts >= ? THEN 1 ELSE 0 END) AS stuck, MIN(created_at) AS oldest FROM sync_queue',
    [MAX_ATTEMPTS],
  );
  const groups = await db.getAllAsync<{ entity: string; n: number }>('SELECT entity, COUNT(*) AS n FROM sync_queue GROUP BY entity ORDER BY n DESC');
  const last = await getSetting(db, 'last_sync_at');
  const items = rows.map((r): PendingAction => ({
    id: r.id, entity: r.entity, entityId: r.entity_id, op: r.op, createdAt: r.created_at, attempts: r.attempts,
    lastError: r.last_error, nextAttemptAt: r.next_attempt_at, stuck: r.attempts >= MAX_ATTEMPTS, approxBytes: estimateBytes(r.payload),
  }));
  return {
    pending: total?.n ?? 0,
    stuck: total?.stuck ?? 0,
    lastSyncAt: last ? Number(last) : null,
    oldestPendingAt: total?.oldest ?? null,
    approxUploadBytes: items.reduce((s, i) => s + i.approxBytes, 0),
    byEntity: groups.map((g) => ({ entity: g.entity, count: g.n })),
    items,
  };
}
