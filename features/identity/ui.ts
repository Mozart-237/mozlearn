// Aides d'écran du lot a1 (React). La logique métier reste dans les autres fichiers de features/identity.
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../state/AppContext';
import { currentUserId } from './repository';
import { getIdentityTransport } from './service';
import type { IdentityErrorCode, IdentityTransport } from './transport';
import { IdentityError } from './transport';
import type { Messages } from '../../i18n';

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => (k in vars ? String(vars[k]) : ''));
}

// Profil courant + transport (Http si un serveur est configuré, sinon simulation).
export function useIdentity(): { db: ReturnType<typeof useApp>['db']; userId: string | null; loaded: boolean; transport: IdentityTransport; reload: () => void } {
  const { db } = useApp();
  const [userId, setUserId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!db) return;
    let off = false;
    currentUserId(db)
      .then((id) => { if (!off) { setUserId(id); setLoaded(true); } })
      .catch(() => { if (!off) setLoaded(true); });
    return () => { off = true; };
  }, [db, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { db, userId, loaded, transport: getIdentityTransport(), reload };
}

export function errorCodeOf(e: unknown): IdentityErrorCode {
  return e instanceof IdentityError ? e.code : 'unknown';
}

export function formatDateTime(ms: number, lang: string): string {
  try {
    return new Date(ms).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}


export function errorText(t: Messages, code: IdentityErrorCode): string {
  const m = t.wp_a1;
  switch (code) {
    case 'invalid_code': return m.errInvalidCode;
    case 'rate_limited': return m.errRateLimited;
    case 'network': return m.errNetwork;
    case 'unsupported': return m.errUnsupported;
    case 'unavailable': return m.errUnavailable;
    case 'invalid': return m.errInvalid;
    case 'unauthorized': return m.errUnauthorized;
    default: return m.errUnknown;
  }
}
