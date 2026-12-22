import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../../db/settings';

export const MB = 1024 * 1024;

export type Tri = 'off' | 'auto' | 'on';

export type OfflineSettings = {
  /** plafond d'espace des packs téléchargés (octets) */
  capBytes: number;
  /** plafond du cache de consultation en ligne (octets) */
  cacheCapBytes: number;
  wifiOnly: boolean;
  dataSaver: Tri;
  lowPower: Tri;
  /** n'envoyer les résultats en attente qu'en Wi-Fi */
  syncWifiOnly: boolean;
  /** concours prioritaire pour les téléchargements (réglage `selected_exam` si absent) */
  chosenExamId: string | null;
};

export const DEFAULTS: OfflineSettings = {
  capBytes: 500 * MB,
  cacheCapBytes: 50 * MB,
  wifiOnly: false,
  dataSaver: 'auto',
  lowPower: 'auto',
  syncWifiOnly: false,
  chosenExamId: null,
};

const KEYS = {
  capBytes: 'h.cap_bytes',
  cacheCapBytes: 'h.cache_cap_bytes',
  wifiOnly: 'h.wifi_only',
  dataSaver: 'h.data_saver',
  lowPower: 'h.low_power',
  syncWifiOnly: 'h.sync_wifi_only',
} as const;

export function parseTri(v: string | null | undefined, d: Tri): Tri {
  return v === 'off' || v === 'auto' || v === 'on' ? v : d;
}
export function parsePositive(v: string | null | undefined, d: number): number {
  const n = Number(v);
  return v != null && Number.isFinite(n) && n >= 0 ? Math.floor(n) : d;
}

export async function loadSettings(db: SQLiteDatabase): Promise<OfflineSettings> {
  const g = (k: string) => getSetting(db, k);
  return {
    capBytes: parsePositive(await g(KEYS.capBytes), DEFAULTS.capBytes),
    cacheCapBytes: parsePositive(await g(KEYS.cacheCapBytes), DEFAULTS.cacheCapBytes),
    wifiOnly: (await g(KEYS.wifiOnly)) === '1',
    dataSaver: parseTri(await g(KEYS.dataSaver), DEFAULTS.dataSaver),
    lowPower: parseTri(await g(KEYS.lowPower), DEFAULTS.lowPower),
    syncWifiOnly: (await g(KEYS.syncWifiOnly)) === '1',
    chosenExamId: await g('selected_exam'),
  };
}

export async function saveSetting<K extends keyof typeof KEYS>(db: SQLiteDatabase, key: K, value: OfflineSettings[K]) {
  const v = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await setSetting(db, KEYS[key], v);
}
