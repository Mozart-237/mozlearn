// Assemblage de l'application : stockage expo-file-system, SHA-256 expo-crypto, import c1, réseau netinfo.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getNetworkSample } from '../offline/network';
import { classifyQuality, resolveMode } from '../offline/mode';
import { loadSettings } from '../offline/settings';
import { importPack } from '../study/packImport';
import { expoHasher } from './hash';
import { PackManager } from './manager';
import { ExpoPackStorage } from './storageFs';
import { HttpPackTransport, MockPackTransport } from './transport';
import { isBackendConfigured } from '../../integrations/http';
import { PackError, type OnPackReady, type PackTransport } from './types';

/** Import du contenu dans la base : lit le fichier principal du manifeste et le confie à c1. */
export const importIntoDb = (db: SQLiteDatabase): OnPackReady => async (manifest, files) => {
  const raw = await files.read(manifest.main);
  const json = JSON.parse(new TextDecoder().decode(raw));
  const res = await importPack(db, json);
  if (!res.ok) throw new PackError('import_failed', res.errors.map((e) => JSON.stringify(e)).join('; ').slice(0, 300));
};

let transport: PackTransport | null = null;
export function getPackTransport(): PackTransport {
  if (!transport) transport = isBackendConfigured() ? new HttpPackTransport() : new MockPackTransport(expoHasher);
  return transport;
}

export function createPackManager(db: SQLiteDatabase): PackManager {
  return new PackManager({
    db,
    storage: new ExpoPackStorage(),
    transport: getPackTransport(),
    hash: expoHasher,
    onPackReady: importIntoDb(db),
    getNetwork: async () => {
      const n = await getNetworkSample();
      return { online: n.online, wifi: n.type === 'wifi' || n.type === 'ethernet', expensive: n.expensive === true };
    },
    chunkBytes: async () => {
      const n = await getNetworkSample();
      const s = await loadSettings(db);
      return resolveMode({ dataSaver: s.dataSaver, lowPower: s.lowPower, quality: classifyQuality(n), metered: n.expensive === true, sessionMinutes: 0 }).chunkBytes;
    },
  });
}
