import { useMemo } from 'react';
import { useApp } from '../../state/AppContext';
import { createPackManager } from './runtime';
import type { PackManager } from './manager';
import type { PackRow } from './types';
import type { Messages } from '../../i18n';
import { fill } from '../offline/text';

let shared: { db: unknown; manager: PackManager } | null = null;

/** Un seul gestionnaire par base ouverte (la file d'attente est mémorisée dans l'instance). */
export function usePackManager(): PackManager | null {
  const { db } = useApp();
  return useMemo(() => {
    if (!db) return null;
    if (!shared || shared.db !== db) shared = { db, manager: createPackManager(db) };
    return shared.manager;
  }, [db]);
}

export function errorText(t: Messages, code: string): string {
  const m = t.wp_h;
  switch (code) {
    case 'cap_exceeded': return m.errCap;
    case 'wifi_required': return m.errWifi;
    case 'offline': return m.errOffline;
    case 'checksum_mismatch': return m.errChecksum;
    case 'import_failed': return m.errImport;
    case 'unknown_pack': return m.errUnknown;
    default: return m.errTransport;
  }
}

export function statusText(t: Messages, r: PackRow): string {
  const m = t.wp_h;
  if (r.paused) return m.stPaused;
  switch (r.status) {
    case 'queued': return m.stQueued;
    case 'downloading': return fill(m.stDownloading, { pct: Math.round(r.progress * 100) });
    case 'ready': return r.error === 'import_failed' ? m.errImport : m.stReady;
    case 'failed': return r.error ? errorText(t, r.error) : m.stFailed;
    case 'outdated': return m.stOutdated;
    default: return m.stNone;
  }
}
