import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../db/settings';
import { resolveConflict } from './conflicts';
import { getNetwork } from './network';
import {
  compactQueue,
  countPending,
  enqueueChange,
  getDeviceId,
  hasPendingFor,
  markDone,
  markFailed,
  markRejected,
  takeDueBatch,
} from './queue';
import type { ApplyRemote, PushResult, SyncReport, SyncTransport } from './types';

export type SyncDeps = {
  transport: SyncTransport;
  applyRemote: ApplyRemote;
  isOnline?: () => Promise<boolean>;
  now?: () => number;
  pushBatchSize?: number;
  pullPageSize?: number;
  maxRounds?: number;
};

let running = false;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runSync(db: SQLiteDatabase, deps: SyncDeps): Promise<SyncReport> {
  const report: SyncReport = {
    status: 'done',
    pushed: 0,
    pulled: 0,
    conflicts: 0,
    rejected: 0,
    pending: 0,
  };

  if (running) return { ...report, status: 'busy' };

  const now = deps.now ?? Date.now;
  const isOnline = deps.isOnline ?? (async () => (await getNetwork()).online);

  if (!(await isOnline())) {
    report.status = 'offline';
    report.pending = await countPending(db);
    return report;
  }

  running = true;
  try {
    const deviceId = await getDeviceId(db);
    const batchSize = deps.pushBatchSize ?? 50;
    const pageSize = deps.pullPageSize ?? 200;
    const rounds = deps.maxRounds ?? 20;

    await compactQueue(db);

    // ---------- 1. Envoyer ce qui a été fait hors ligne ----------
    for (let round = 0; round < rounds; round += 1) {
      const batch = await takeDueBatch(db, deviceId, batchSize, now());
      if (batch.length === 0) break;

      let results: PushResult[];
      try {
        results = await deps.transport.push(batch.map((b) => b.push));
      } catch (error) {
        await markFailed(db, batch, messageOf(error), now());
        throw error;
      }

      const byOp = new Map<string, PushResult>(results.map((r) => [r.opId, r]));
      const doneIds: number[] = [];

      for (const item of batch) {
        const result = byOp.get(item.push.opId);
        if (!result) {
          await markFailed(db, [item], 'no_result', now());
        } else if (result.status === 'ok') {
          doneIds.push(item.id);
          report.pushed += 1;
        } else if (result.status === 'conflict') {
          const { entity, entityId, payload, op } = item.push;
          const merged =
            op === 'delete' || !payload
              ? result.serverRecord
              : resolveConflict(entity, payload, result.serverRecord);
          await markDone(db, [item.id]);
          await deps.applyRemote(db, {
            entity,
            entityId,
            op: 'upsert',
            record: merged,
            serverTime: now(),
          });
          if (JSON.stringify(merged) !== JSON.stringify(result.serverRecord)) {
            await enqueueChange(db, entity, entityId, 'upsert', merged, now(), 30000);
          }
          report.conflicts += 1;
        } else {
          await markRejected(db, item.id, result.reason);
          report.rejected += 1;
        }
      }

      await markDone(db, doneIds);
      if (batch.length < batchSize) break;
    }

    // ---------- 2. Récupérer les nouveautés du serveur ----------
    let cursor = await getSetting(db, 'pull_cursor');
    for (let round = 0; round < rounds; round += 1) {
      const page = await deps.transport.pull(cursor, pageSize);

      await db.withTransactionAsync(async () => {
        for (const change of page.changes) {
          // Une modification locale en attente reste prioritaire jusqu'à son envoi
          if (await hasPendingFor(db, change.entity, change.entityId)) continue;
          await deps.applyRemote(db, change);
          report.pulled += 1;
        }
      });

      cursor = page.nextCursor;
      await setSetting(db, 'pull_cursor', cursor);
      if (!page.hasMore) break;
    }

    await setSetting(db, 'last_sync_at', String(now()));
  } catch (error) {
    report.status = 'error';
    report.error = messageOf(error);
  } finally {
    running = false;
  }

  try {
    report.pending = await countPending(db);
  } catch {
    // le compteur est facultatif
  }
  return report;
      }
