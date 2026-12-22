// Gestionnaire de packs : catalogue, téléchargement avec reprise, vérification, mise à jour différentielle,
// file d'attente, plafond d'espace, cache de consultation (LRU), nettoyage. Aucune dépendance Expo/React :
// stockage, transport, empreinte et import sont injectés.
import type { SQLiteDatabase } from 'expo-sqlite';
import { loadSettings } from '../offline/settings';
import { diffFiles, pickCleanup, rankPacks } from './ranking';
import {
  cacheDelete, cacheEntries, cachePut, cacheTouch, deleteDownloadState, getPackRow, listPackRows, localFiles,
  recordUsage, replaceLocalFiles, setDownload, touchPack, upsertCatalog, usedBytes,
} from './repository';
import {
  PackError, type Hasher, type NetworkLite, type OnPackReady, type PackManifest, type PackMeta, type PackRow,
  type PackStorage, type PackTransport,
} from './types';

export type PackProgress = { packId: string; doneBytes: number; totalBytes: number; file: string };

export type ManagerDeps = {
  db: SQLiteDatabase;
  storage: PackStorage;
  transport: PackTransport;
  hash: Hasher;
  /** import du contenu dans la base (module c1 : importPack) ; injecté, jamais importé ici */
  onPackReady?: OnPackReady;
  onPackRemoved?: (packId: string) => Promise<void>;
  getNetwork?: () => Promise<NetworkLite>;
  now?: () => number;
  chunkBytes?: () => number | Promise<number>;
  onProgress?: (p: PackProgress) => void;
};

const enc = new TextEncoder();
const dir = (id: string) => `packs/${id}`;
const finalPath = (id: string, p: string) => `${dir(id)}/files/${p}`;
const stagePath = (id: string, p: string) => `${dir(id)}/.stage/${p}`;

function safePath(p: string): string {
  if (!p || p.startsWith('/') || p.split('/').some((s) => s === '..' || s === '')) throw new PackError('transport', `chemin refusé : ${p}`);
  return p;
}

export function packChecksum(files: { sha256: string }[], hash: Hasher): Promise<string> {
  return hash(enc.encode(files.map((f) => f.sha256).join('')));
}

export class PackManager {
  private pauseRequests = new Set<string>();
  private running = false;
  d: ManagerDeps;
  constructor(deps: ManagerDeps) {
    this.d = deps;
  }

  private now() {
    return (this.d.now ?? Date.now)();
  }

  // ---------- catalogue ----------
  async refreshCatalog(): Promise<PackMeta[]> {
    const packs = await this.d.transport.listPacks();
    await upsertCatalog(this.d.db, packs, this.now());
    return packs;
  }

  list(): Promise<PackRow[]> {
    return listPackRows(this.d.db);
  }

  // ---------- jauge ----------
  async gauge() {
    const s = await loadSettings(this.d.db);
    const u = await usedBytes(this.d.db);
    const used = u.packs + u.cache;
    return { packsBytes: u.packs, cacheBytes: u.cache, usedBytes: used, capBytes: s.capBytes, ratio: s.capBytes > 0 ? Math.min(1, used / s.capBytes) : 1 };
  }

  // ---------- estimation avant téléchargement ----------
  async estimate(packId: string) {
    const row = await getPackRow(this.d.db, packId);
    if (!row) throw new PackError('unknown_pack');
    let total = row.sizeBytes;
    let toFetch = row.sizeBytes;
    try {
      const m = await this.d.transport.getManifest(packId);
      total = m.files.reduce((s, f) => s + f.size, 0);
      const local = row.localVersion !== null ? await localFiles(this.d.db, packId) : [];
      toFetch = diffFiles(local, m.files).bytesToFetch;
    } catch {
      /* hors ligne : taille du catalogue */
    }
    const g = await this.gauge();
    const net = Math.max(0, total - row.diskBytes);
    return { totalBytes: total, bytesToFetch: toFetch, fits: g.usedBytes + net <= g.capBytes, freeUnderCap: Math.max(0, g.capBytes - g.usedBytes) };
  }

  // ---------- téléchargement ----------
  pause(packId: string) {
    this.pauseRequests.add(packId);
  }

  async enqueue(packId: string): Promise<void> {
    const row = await getPackRow(this.d.db, packId);
    if (!row) throw new PackError('unknown_pack');
    if (row.status === 'downloading') return;
    await setDownload(this.d.db, packId, { status: row.status === 'ready' ? 'ready' : 'queued', paused: false, error: null });
    if (row.status === 'outdated') await setDownload(this.d.db, packId, { status: 'queued' });
    // un pack déjà installé en cours de mise à jour garde sa version locale (delta)
  }

  /** À appeler au démarrage : un téléchargement interrompu par la fermeture de l'app redevient « en file ». */
  async recoverInterrupted(): Promise<void> {
    await this.d.db.runAsync("UPDATE pack_downloads SET status = 'queued' WHERE status = 'downloading'");
  }

  private async network(): Promise<NetworkLite> {
    return (await this.d.getNetwork?.()) ?? { online: true, wifi: true, expensive: false };
  }

  async download(packId: string): Promise<void> {
    const { db, storage, transport, hash } = this.d;
    const row = await getPackRow(db, packId);
    if (!row) throw new PackError('unknown_pack');
    const settings = await loadSettings(db);
    const net = await this.network();
    if (!net.online) throw new PackError('offline');
    if (settings.wifiOnly && !net.wifi) throw new PackError('wifi_required');

    this.pauseRequests.delete(packId);
    let manifest: PackManifest;
    try {
      manifest = await transport.getManifest(packId);
    } catch (e) {
      await setDownload(db, packId, { status: 'failed', error: 'transport' });
      throw e instanceof PackError ? e : new PackError('transport', String(e));
    }
    const files = manifest.files.map((f) => ({ ...f, path: safePath(f.path) }));
    const total = files.reduce((s, f) => s + f.size, 0);
    const hadLocal = row.localVersion !== null;
    const local = hadLocal ? await localFiles(db, packId) : [];
    const diff = diffFiles(local, files);

    // plafond d'espace : l'ancienne version est libérée après la mise à jour
    const u = await usedBytes(db);
    if (u.packs + u.cache - (hadLocal ? row.diskBytes : 0) + total > settings.capBytes) {
      await setDownload(db, packId, { status: hadLocal ? 'outdated' : 'failed', error: 'cap_exceeded' });
      throw new PackError('cap_exceeded');
    }
    const free = await storage.freeBytes?.();
    if (free != null && free < diff.bytesToFetch) {
      await setDownload(db, packId, { status: hadLocal ? 'outdated' : 'failed', error: 'cap_exceeded' });
      throw new PackError('cap_exceeded', 'espace disque insuffisant');
    }

    await setDownload(db, packId, { status: 'downloading', paused: false, error: null });
    let done = diff.unchanged.reduce((s, f) => s + f.size, 0);
    const progress = async (file: string) => {
      await setDownload(db, packId, { progress: total > 0 ? Math.min(1, done / total) : 1 });
      this.d.onProgress?.({ packId, doneBytes: done, totalBytes: total, file });
    };

    try {
      for (const f of diff.changed) {
        const stage = stagePath(packId, f.path);
        const part = `${stage}.part`;
        // fichier déjà complet d'une session précédente ?
        const staged = await storage.size(stage);
        if (staged === f.size && (await hash(await storage.read(stage))) === f.sha256) {
          done += f.size;
          await progress(f.path);
          continue;
        }
        if (staged !== null) await storage.remove(stage);
        let have = (await storage.size(part)) ?? 0;
        if (have > f.size) {
          await storage.remove(part);
          have = 0;
        }
        done += have; // reprise : on ne retélécharge pas l'octet déjà reçu
        while (have < f.size) {
          if (this.pauseRequests.has(packId)) throw new PackError('paused');
          const chunk = (await this.d.chunkBytes?.()) ?? 256 * 1024;
          const end = Math.min(f.size, have + Math.max(1024, chunk));
          let res;
          try {
            res = await transport.fetchRange(packId, manifest.version, f.path, have, end);
          } catch (e) {
            throw e instanceof PackError ? e : new PackError('transport', String(e));
          }
          if (res.bytes.length === 0) throw new PackError('transport', 'réponse vide');
          const bytes = res.bytes.length > end - have ? res.bytes.slice(0, end - have) : res.bytes;
          await storage.append(part, bytes);
          have += bytes.length;
          done += bytes.length;
          await recordUsage(db, bytes.length, 0, this.now());
          await progress(f.path);
        }
        await storage.move(part, stage);
        if ((await hash(await storage.read(stage))) !== f.sha256) {
          await storage.remove(stage);
          throw new PackError('checksum_mismatch', f.path);
        }
      }

      // somme de contrôle du pack entier (catalogue)
      const all = files;
      if (row.checksum) {
        const sum = await packChecksum(all, hash);
        if (sum !== row.checksum) throw new PackError('checksum_mismatch', 'pack');
      }

      // validation : on remplace les fichiers modifiés, on supprime les disparus
      for (const f of diff.changed) await storage.move(stagePath(packId, f.path), finalPath(packId, f.path));
      for (const p of diff.removed) await storage.remove(finalPath(packId, p));
      await storage.removeDir(`${dir(packId)}/.stage`);
      await replaceLocalFiles(db, packId, files.map((f) => ({ path: f.path, size: f.size, sha256: f.sha256 })));
      const now = this.now();
      await setDownload(db, packId, {
        status: 'ready', progress: 1, version: manifest.version, diskBytes: total, downloadedAt: now,
        lastUsedAt: now, error: null, localPath: `${dir(packId)}/files`,
      });
    } catch (e) {
      const err = e instanceof PackError ? e : new PackError('transport', String(e));
      if (err.code === 'paused') {
        this.pauseRequests.delete(packId);
        await setDownload(db, packId, { status: 'queued', paused: true });
      } else if (err.code === 'checksum_mismatch') {
        await storage.removeDir(`${dir(packId)}/.stage`);
        await setDownload(db, packId, { status: hadLocal ? 'outdated' : 'failed', progress: 0, error: err.code });
      } else {
        await setDownload(db, packId, { status: hadLocal ? 'outdated' : 'failed', error: err.code });
      }
      throw err;
    }

    await this.callReady(packId, manifest);
  }

  private async callReady(packId: string, manifest: PackManifest) {
    if (!this.d.onPackReady) return;
    const paths = manifest.files.map((f) => f.path);
    try {
      await this.d.onPackReady(manifest, { paths, read: (p) => this.d.storage.read(finalPath(packId, safePath(p))) });
    } catch (e) {
      await setDownload(this.d.db, packId, { error: 'import_failed' });
      throw new PackError('import_failed', String(e));
    }
  }

  /** Relance l'import d'un pack déjà téléchargé (après une erreur d'import). */
  async reimport(packId: string): Promise<void> {
    const manifest = await this.d.transport.getManifest(packId).catch(() => null);
    const local = await localFiles(this.d.db, packId);
    const m: PackManifest = manifest && manifest.files.length === local.length ? manifest : { id: packId, version: 0, main: manifest?.main ?? 'pack.json', files: local };
    await this.callReady(packId, m);
    await setDownload(this.d.db, packId, { error: null });
  }

  // ---------- file d'attente ----------
  async runQueue(): Promise<{ done: string[]; failed: { id: string; code: string }[] }> {
    const out = { done: [] as string[], failed: [] as { id: string; code: string }[] };
    if (this.running) return out;
    this.running = true;
    try {
      const settings = await loadSettings(this.d.db);
      for (;;) {
        const rows = (await listPackRows(this.d.db)).filter((r) => r.status === 'queued' && !r.paused && !out.failed.some((f) => f.id === r.id) && !out.done.includes(r.id));
        const next = rankPacks(rows, settings.chosenExamId)[0];
        if (!next) break;
        try {
          await this.download(next.id);
          out.done.push(next.id);
        } catch (e) {
          const code = e instanceof PackError ? e.code : 'transport';
          out.failed.push({ id: next.id, code });
          if (code === 'offline' || code === 'wifi_required' || code === 'cap_exceeded') break; // inutile d'essayer les suivants
        }
      }
    } finally {
      this.running = false;
    }
    return out;
  }

  // ---------- suppression, nettoyage ----------
  async remove(packId: string): Promise<void> {
    await this.d.storage.removeDir(dir(packId));
    await deleteDownloadState(this.d.db, packId);
    await this.d.onPackRemoved?.(packId);
  }

  /** Packs à proposer au nettoyage pour libérer `needBytes` (moins récemment utilisés, concours choisi en dernier). */
  async cleanupCandidates(needBytes: number): Promise<PackRow[]> {
    const settings = await loadSettings(this.d.db);
    const rows = (await listPackRows(this.d.db)).filter((r) => r.localVersion !== null);
    const ids = pickCleanup(rows, needBytes, settings.chosenExamId);
    return ids.map((id) => rows.find((r) => r.id === id)!).filter(Boolean);
  }

  /** Packs non ouverts depuis `days` jours. */
  async staleCandidates(days: number): Promise<PackRow[]> {
    const limit = this.now() - days * 86400000;
    return (await listPackRows(this.d.db)).filter((r) => r.localVersion !== null && (r.lastUsedAt ?? 0) < limit);
  }

  /** Suppression automatique des packs peu utilisés, SEULEMENT si l'utilisateur confirme. */
  async cleanup(candidates: PackRow[], confirm: (c: PackRow[]) => Promise<boolean>): Promise<string[]> {
    if (candidates.length === 0 || !(await confirm(candidates))) return [];
    for (const c of candidates) await this.remove(c.id);
    return candidates.map((c) => c.id);
  }

  // ---------- mises à jour ----------
  async checkUpdates(): Promise<PackRow[]> {
    await this.refreshCatalog();
    return (await listPackRows(this.d.db)).filter((r) => r.status === 'outdated');
  }

  // ---------- consultation en ligne (sans téléchargement) avec cache LRU ----------
  async readOnline(packId: string, path: string): Promise<Uint8Array> {
    const { db, storage, transport } = this.d;
    safePath(path);
    const local = await storage.size(finalPath(packId, path));
    if (local !== null) {
      await touchPack(db, packId, this.now());
      return storage.read(finalPath(packId, path));
    }
    const row = await getPackRow(db, packId);
    if (!row) throw new PackError('unknown_pack');
    const key = `${packId}@${row.version}/${path}`;
    const cpath = `cache/${key.replace(/[^A-Za-z0-9._@-]/g, '_')}`;
    if ((await storage.size(cpath)) !== null) {
      await cacheTouch(db, key, this.now());
      return storage.read(cpath);
    }
    const net = await this.network();
    if (!net.online) throw new PackError('offline');
    let res;
    try {
      res = await transport.fetchRange(packId, row.version, path, 0);
    } catch (e) {
      throw e instanceof PackError ? e : new PackError('transport', String(e));
    }
    await recordUsage(db, res.bytes.length, 0, this.now());
    const cap = (await loadSettings(db)).cacheCapBytes;
    if (res.bytes.length <= cap) {
      await storage.write(cpath, res.bytes);
      await cachePut(db, key, res.bytes.length, this.now());
      await this.evictCache(cap, key);
    }
    return res.bytes;
  }

  /** Éviction LRU jusqu'à respecter le plafond ; l'entrée `keep` n'est jamais évincée. */
  async evictCache(cap: number, keep?: string): Promise<number> {
    const entries = await cacheEntries(this.d.db); // plus ancien d'abord
    let total = entries.reduce((s, e) => s + e.size, 0);
    let evicted = 0;
    for (const e of entries) {
      if (total <= cap) break;
      if (e.key === keep) continue;
      await this.d.storage.remove(`cache/${e.key.replace(/[^A-Za-z0-9._@-]/g, '_')}`);
      await cacheDelete(this.d.db, e.key);
      total -= e.size;
      evicted += 1;
    }
    return evicted;
  }

  async clearCache(): Promise<void> {
    for (const e of await cacheEntries(this.d.db)) await cacheDelete(this.d.db, e.key);
    await this.d.storage.removeDir('cache');
  }
}
