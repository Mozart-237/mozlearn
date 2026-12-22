import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';
import type { PackContent, PackMeta, PackRow, PackStatus } from './types';

type Row = {
  id: string; scope: string; scope_id: string; exam_id: string | null; title: string | null; lang: string;
  version: number; size_bytes: number | null; checksum: string | null; url: string; includes: string | null;
  published_at: string | null; priority: number; stars: number; simulation: number;
  status: string | null; progress: number | null; local_version: number | null; paused: number | null;
  disk_bytes: number | null; last_used_at: number | null; error: string | null;
};

const SELECT = `SELECT c.id, c.scope, c.scope_id, c.exam_id, c.title, c.lang, c.version, c.size_bytes, c.checksum, c.url,
  c.includes, c.published_at, c.priority, c.stars, c.simulation,
  d.status, d.progress, d.version AS local_version, d.paused, d.disk_bytes, d.last_used_at, d.error
  FROM content_packs c LEFT JOIN pack_downloads d ON d.pack_id = c.id`;

function parseIncludes(v: string | null): PackContent[] {
  try {
    const a = v ? JSON.parse(v) : [];
    return Array.isArray(a) ? (a as PackContent[]) : [];
  } catch {
    return [];
  }
}

function toRow(r: Row): PackRow {
  return {
    id: r.id, scope: r.scope, scopeId: r.scope_id, examId: r.exam_id, title: r.title ?? r.id, lang: r.lang,
    version: r.version, sizeBytes: r.size_bytes ?? 0, checksum: r.checksum, url: r.url,
    includes: parseIncludes(r.includes), updatedAt: r.published_at, priority: r.priority, stars: r.stars,
    simulation: r.simulation === 1, status: (r.status as PackStatus | null) ?? 'none', progress: r.progress ?? 0,
    localVersion: r.local_version, paused: r.paused === 1, diskBytes: r.disk_bytes ?? 0,
    lastUsedAt: r.last_used_at, error: r.error,
  };
}

export async function listPackRows(db: SQLiteDatabase): Promise<PackRow[]> {
  const rows = await db.getAllAsync<Row>(`${SELECT} ORDER BY c.priority, c.id`);
  return rows.map(toRow);
}

export async function getPackRow(db: SQLiteDatabase, id: string): Promise<PackRow | null> {
  const r = await db.getFirstAsync<Row>(`${SELECT} WHERE c.id = ?`, [id]);
  return r ? toRow(r) : null;
}

/** Enregistre le catalogue reçu du serveur (ou de la simulation). Ne touche pas aux téléchargements. */
export async function upsertCatalog(db: SQLiteDatabase, packs: PackMeta[], now: number): Promise<void> {
  for (const p of packs) {
    await db.runAsync(
      `INSERT INTO content_packs (id, scope, scope_id, lang, version, size_bytes, checksum, url, updated_at,
         title, exam_id, includes, priority, stars, simulation, published_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET scope=excluded.scope, scope_id=excluded.scope_id, lang=excluded.lang,
         version=excluded.version, size_bytes=excluded.size_bytes, checksum=excluded.checksum, url=excluded.url,
         updated_at=excluded.updated_at, title=excluded.title, exam_id=excluded.exam_id, includes=excluded.includes,
         priority=excluded.priority, stars=excluded.stars, simulation=excluded.simulation, published_at=excluded.published_at`,
      [p.id, p.scope, p.scopeId, p.lang, p.version, p.sizeBytes, p.checksum, p.url, now, p.title, p.examId ?? null,
        JSON.stringify(p.includes), p.priority, p.stars ?? 0, p.simulation ? 1 : 0, p.updatedAt],
    );
    const d = await db.getFirstAsync<{ version: number | null; status: string }>(
      'SELECT version, status FROM pack_downloads WHERE pack_id = ?', [p.id]);
    if (d && d.status === 'ready' && d.version != null && p.version > d.version) {
      await db.runAsync("UPDATE pack_downloads SET status = 'outdated' WHERE pack_id = ?", [p.id]);
    }
  }
}

export async function setDownload(
  db: SQLiteDatabase,
  packId: string,
  patch: Partial<{ status: PackStatus; progress: number; version: number | null; paused: boolean; diskBytes: number;
    lastUsedAt: number; error: string | null; downloadedAt: number; localPath: string | null }>,
): Promise<void> {
  await db.runAsync("INSERT INTO pack_downloads (pack_id, status) VALUES (?, 'queued') ON CONFLICT(pack_id) DO NOTHING", [packId]);
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  const add = (col: string, v: string | number | null | undefined) => { if (v !== undefined) { sets.push(`${col} = ?`); args.push(v); } };
  add('status', patch.status);
  add('progress', patch.progress);
  add('version', patch.version);
  add('paused', patch.paused === undefined ? undefined : patch.paused ? 1 : 0);
  add('disk_bytes', patch.diskBytes);
  add('last_used_at', patch.lastUsedAt);
  add('error', patch.error);
  add('downloaded_at', patch.downloadedAt);
  add('local_path', patch.localPath);
  if (!sets.length) return;
  await db.runAsync(`UPDATE pack_downloads SET ${sets.join(', ')} WHERE pack_id = ?`, [...args, packId]);
}

export async function localFiles(db: SQLiteDatabase, packId: string) {
  return db.getAllAsync<{ path: string; size: number; sha256: string }>(
    'SELECT path, size, sha256 FROM h_pack_files WHERE pack_id = ?', [packId]);
}

export async function replaceLocalFiles(db: SQLiteDatabase, packId: string, files: { path: string; size: number; sha256: string }[]) {
  await db.runAsync('DELETE FROM h_pack_files WHERE pack_id = ?', [packId]);
  for (const f of files) {
    await db.runAsync('INSERT INTO h_pack_files (pack_id, path, size, sha256) VALUES (?,?,?,?)', [packId, f.path, f.size, f.sha256]);
  }
}

export async function deleteDownloadState(db: SQLiteDatabase, packId: string) {
  await db.runAsync('DELETE FROM h_pack_files WHERE pack_id = ?', [packId]);
  await db.runAsync('DELETE FROM pack_downloads WHERE pack_id = ?', [packId]);
}

export async function usedBytes(db: SQLiteDatabase): Promise<{ packs: number; cache: number }> {
  const a = await db.getFirstAsync<{ n: number | null }>("SELECT SUM(disk_bytes) AS n FROM pack_downloads WHERE version IS NOT NULL");
  const b = await db.getFirstAsync<{ n: number | null }>('SELECT SUM(size) AS n FROM h_cache');
  return { packs: a?.n ?? 0, cache: b?.n ?? 0 };
}

export async function touchPack(db: SQLiteDatabase, packId: string, now: number = Date.now()) {
  await db.runAsync('UPDATE pack_downloads SET last_used_at = ? WHERE pack_id = ?', [now, packId]);
}

// ---- cache de consultation en ligne (LRU) ----
export async function cacheEntries(db: SQLiteDatabase) {
  return db.getAllAsync<{ key: string; size: number; last_used_at: number }>('SELECT key, size, last_used_at FROM h_cache ORDER BY last_used_at');
}
export async function cachePut(db: SQLiteDatabase, key: string, size: number, now: number) {
  await db.runAsync('INSERT INTO h_cache (key, size, last_used_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET size=excluded.size, last_used_at=excluded.last_used_at', [key, size, now]);
}
export async function cacheTouch(db: SQLiteDatabase, key: string, now: number) {
  await db.runAsync('UPDATE h_cache SET last_used_at = ? WHERE key = ?', [now, key]);
}
export async function cacheDelete(db: SQLiteDatabase, key: string) {
  await db.runAsync('DELETE FROM h_cache WHERE key = ?', [key]);
}

// ---- compteur de données par semaine ----
export function weekStart(ts: number): string {
  const d = new Date(ts);
  const day = (d.getUTCDay() + 6) % 7; // lundi = 0
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return m.toISOString().slice(0, 10);
}
export async function recordUsage(db: SQLiteDatabase, down: number, up: number, now: number = Date.now()) {
  if (down <= 0 && up <= 0) return;
  await db.runAsync(
    `INSERT INTO h_usage (week_start, bytes_down, bytes_up) VALUES (?,?,?)
     ON CONFLICT(week_start) DO UPDATE SET bytes_down = bytes_down + excluded.bytes_down, bytes_up = bytes_up + excluded.bytes_up`,
    [weekStart(now), Math.max(0, down), Math.max(0, up)]);
}
export async function usageHistory(db: SQLiteDatabase, weeks = 8) {
  const rows = await db.getAllAsync<{ week_start: string; bytes_down: number; bytes_up: number }>(
    'SELECT week_start, bytes_down, bytes_up FROM h_usage ORDER BY week_start DESC LIMIT ?', [weeks]);
  return rows.map((r) => ({ weekStart: r.week_start, down: r.bytes_down, up: r.bytes_up }));
}

// ---- réglages (app_settings) ----
export { getSetting, setSetting };
