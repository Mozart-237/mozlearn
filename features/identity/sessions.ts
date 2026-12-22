// Sessions multi-appareils et détection de comptes partagés : logique pure et explicable.

export type SessionInfo = {
  id: string;
  deviceId: string;
  label: string;
  platform: string;
  createdAt: number;
  lastSeenAt: number;
  revokedAt: number | null;
  current: boolean;
};

// Limite par défaut côté application ; le serveur peut en imposer une autre (champ `limit` de la réponse).
export const DEFAULT_SESSION_LIMIT = 3;

export const activeSessions = (list: SessionInfo[]): SessionInfo[] => list.filter((s) => s.revokedAt === null);

export function isOverLimit(list: SessionInfo[], limit: number = DEFAULT_SESSION_LIMIT): boolean {
  return activeSessions(list).length > limit;
}

// Quand la limite est dépassée, propose de fermer les sessions les moins récentes (jamais la session courante)
export function sessionsToClose(list: SessionInfo[], limit: number = DEFAULT_SESSION_LIMIT): SessionInfo[] {
  const active = activeSessions(list);
  const extra = active.length - limit;
  if (extra <= 0) return [];
  return active.filter((s) => !s.current).sort((a, b) => a.lastSeenAt - b.lastSeenAt).slice(0, extra);
}

export type AccessEvent = { kind: 'session_start' | 'pin_failed' | 'pin_ok' | 'remote_logout'; deviceId: string | null; at: number };

export type SignalId = 'many_devices' | 'simultaneous' | 'device_switching' | 'pin_failures';
export type SignalLevel = 'watch' | 'review';
export type Signal = { id: SignalId; level: SignalLevel; count: number; days?: number; hours?: number };

// Seuils des heuristiques : valeurs de départ de l'application, pas des statistiques mesurées.
export const THRESHOLDS = {
  devicesWindowDays: 30,
  devicesWatch: 4,
  devicesReview: 6,
  activeWindowHours: 24,
  switchWindowHours: 3,
  switchesWatch: 4,
  pinFailWindowHours: 24,
  pinFailWatch: 5,
} as const;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function analyzeAccess(sessions: SessionInfo[], events: AccessEvent[], now: number, limit: number = DEFAULT_SESSION_LIMIT): Signal[] {
  const out: Signal[] = [];

  const recentDevices = new Set(sessions.filter((s) => now - s.createdAt <= THRESHOLDS.devicesWindowDays * DAY).map((s) => s.deviceId));
  if (recentDevices.size >= THRESHOLDS.devicesWatch) {
    out.push({
      id: 'many_devices',
      level: recentDevices.size >= THRESHOLDS.devicesReview ? 'review' : 'watch',
      count: recentDevices.size,
      days: THRESHOLDS.devicesWindowDays,
    });
  }

  const live = activeSessions(sessions).filter((s) => now - s.lastSeenAt <= THRESHOLDS.activeWindowHours * HOUR);
  const liveDevices = new Set(live.map((s) => s.deviceId)).size;
  if (liveDevices > 2) {
    out.push({ id: 'simultaneous', level: liveDevices > limit ? 'review' : 'watch', count: liveDevices, hours: THRESHOLDS.activeWindowHours });
  }

  const starts = events
    .filter((e) => e.kind === 'session_start' && e.deviceId && now - e.at <= THRESHOLDS.switchWindowHours * HOUR)
    .sort((a, b) => a.at - b.at);
  let switches = 0;
  for (let i = 1; i < starts.length; i++) if (starts[i].deviceId !== starts[i - 1].deviceId) switches += 1;
  if (switches >= THRESHOLDS.switchesWatch) {
    out.push({ id: 'device_switching', level: 'watch', count: switches, hours: THRESHOLDS.switchWindowHours });
  }

  const fails = events.filter((e) => e.kind === 'pin_failed' && now - e.at <= THRESHOLDS.pinFailWindowHours * HOUR).length;
  if (fails >= THRESHOLDS.pinFailWatch) {
    out.push({ id: 'pin_failures', level: 'watch', count: fails, hours: THRESHOLDS.pinFailWindowHours });
  }
  return out;
}

export function overallLevel(signals: Signal[]): 'none' | SignalLevel {
  if (signals.some((s) => s.level === 'review')) return 'review';
  return signals.length ? 'watch' : 'none';
}
