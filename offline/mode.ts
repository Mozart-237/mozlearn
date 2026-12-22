// Logique pure : qualité réseau, mode données minimales, mode économie d'énergie, décision de synchronisation.
import type { Tri } from './settings';

export type NetQuality = 'offline' | 'poor' | 'moderate' | 'good';

export type NetSample = {
  online: boolean;
  /** NetInfo `type` : wifi, cellular, ethernet, none, unknown... */
  type: string;
  /** NetInfo details.cellularGeneration : '2g' | '3g' | '4g' | '5g' | null */
  cellularGeneration?: string | null;
  expensive?: boolean;
  /** débit mesuré (Mbit/s) si disponible */
  downlinkMbps?: number | null;
};

export function classifyQuality(n: NetSample): NetQuality {
  if (!n.online) return 'offline';
  if (typeof n.downlinkMbps === 'number') {
    if (n.downlinkMbps < 0.4) return 'poor';
    if (n.downlinkMbps < 2) return 'moderate';
    return 'good';
  }
  if (n.type === 'wifi' || n.type === 'ethernet') return 'good';
  if (n.type === 'cellular') {
    const g = n.cellularGeneration;
    if (g === '2g') return 'poor';
    if (g === '3g') return 'moderate';
    if (g === '4g' || g === '5g') return 'good';
    return 'moderate'; // génération inconnue : prudence
  }
  return 'moderate';
}

export function isUnmetered(n: NetSample): boolean {
  return n.online && (n.type === 'wifi' || n.type === 'ethernet') && n.expensive !== true;
}

export type ModeInput = {
  dataSaver: Tri;
  lowPower: Tri;
  quality: NetQuality;
  metered: boolean;
  /** minutes depuis l'ouverture de l'application (heuristique batterie, sans expo-battery) */
  sessionMinutes: number;
};

export type AppMode = {
  dataSaver: boolean;
  lowPower: boolean;
  /** « auto » à l'origine de l'activation (affiché à l'utilisateur) */
  dataSaverAuto: boolean;
  lowPowerAuto: boolean;
  showImages: boolean;
  heavyAnimations: boolean;
  compressUploads: boolean;
  deferUploads: boolean;
  /** période de synchronisation automatique (ms) */
  syncIntervalMs: number;
  /** taille de bloc de téléchargement (octets) : plus petit sur mauvais réseau pour limiter les pertes */
  chunkBytes: number;
};

/** Heuristique de faible batterie : une très longue session continue. Sans API batterie, c'est un indice, pas une mesure. */
export const LOW_POWER_SESSION_MINUTES = 120;

export function resolveMode(i: ModeInput): AppMode {
  const dsAuto = i.dataSaver === 'auto' && (i.quality === 'poor' || (i.metered && i.quality !== 'good' && i.quality !== 'offline'));
  const lpAuto = i.lowPower === 'auto' && i.sessionMinutes >= LOW_POWER_SESSION_MINUTES;
  const dataSaver = i.dataSaver === 'on' || dsAuto;
  const lowPower = i.lowPower === 'on' || lpAuto;
  return {
    dataSaver,
    lowPower,
    dataSaverAuto: dsAuto,
    lowPowerAuto: lpAuto,
    showImages: !dataSaver,
    heavyAnimations: !dataSaver && !lowPower,
    compressUploads: dataSaver || i.quality === 'poor',
    deferUploads: dataSaver || i.quality === 'poor',
    syncIntervalMs: (lowPower ? 4 : 1) * (dataSaver ? 3 : 1) * 5 * 60 * 1000,
    chunkBytes: i.quality === 'poor' ? 64 * 1024 : i.quality === 'moderate' ? 256 * 1024 : 1024 * 1024,
  };
}

export type SyncDecision = { run: boolean; reason: 'ok' | 'offline' | 'wifi_only' | 'deferred_poor_network' | 'nothing_pending' };

/** Décide s'il faut lancer la synchronisation maintenant (à brancher sur sync/autoSync via docs/integration/h.md). */
export function shouldSyncNow(opts: {
  pending: number;
  online: boolean;
  unmetered: boolean;
  quality: NetQuality;
  syncWifiOnly: boolean;
  deferUploads: boolean;
  /** action explicite de l'utilisateur : ignore le report */
  manual?: boolean;
}): SyncDecision {
  if (!opts.online) return { run: false, reason: 'offline' };
  if (opts.pending === 0 && !opts.manual) return { run: false, reason: 'nothing_pending' };
  if (opts.manual) return { run: true, reason: 'ok' };
  if (opts.syncWifiOnly && !opts.unmetered) return { run: false, reason: 'wifi_only' };
  if (opts.deferUploads && opts.quality === 'poor') return { run: false, reason: 'deferred_poor_network' };
  return { run: true, reason: 'ok' };
}

/** Estimation grossière de la taille d'un envoi (JSON), pour le compteur d'envoi. */
export function estimateBytes(payload: string | null | undefined): number {
  if (!payload) return 0;
  let n = 0;
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i);
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : 3;
  }
  return n + 200; // en-têtes et enveloppe, valeur forfaitaire d'estimation
}
