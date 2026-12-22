// Minuteur de concours blanc fondé sur des horodatages : il survit à la mise en veille, à la fermeture de
// l'application et au redémarrage du téléphone (le temps continue de s'écouler, comme à un vrai concours).
// Anti-triche : l'heure effective ne recule jamais (on garde la dernière heure vue).

export type TimerState = {
  startedAt: number;
  durationSec: number;
  pausedAt: number | null;
  pausedMs: number;
  lastSeen: number;
  allowPause: boolean;
  /** total des reculs d'horloge constatés (ms) */
  clockBackMs: number;
};

export type LockMode = 'strict' | 'training';

export type LockPolicy = {
  blockBack: boolean;
  allowPause: boolean;
  confirmLeave: boolean;
  /** quitter l'écran est consigné comme évènement d'intégrité */
  recordLeaves: boolean;
};

export function lockPolicy(mode: LockMode): LockPolicy {
  return mode === 'strict'
    ? { blockBack: true, allowPause: false, confirmLeave: true, recordLeaves: true }
    : { blockBack: false, allowPause: true, confirmLeave: true, recordLeaves: false };
}

export function startTimer(now: number, durationSec: number, allowPause: boolean): TimerState {
  return { startedAt: now, durationSec: Math.max(1, Math.round(durationSec)), pausedAt: null, pausedMs: 0, lastSeen: now, allowPause, clockBackMs: 0 };
}

export function effectiveNow(state: TimerState, now: number): number {
  return Math.max(now, state.lastSeen);
}

export function elapsedMs(state: TimerState, now: number): number {
  const eff = effectiveNow(state, now);
  const pausedNow = state.pausedAt === null ? 0 : Math.max(0, eff - state.pausedAt);
  return Math.max(0, eff - state.startedAt - state.pausedMs - pausedNow);
}

export function remainingSecFor(state: TimerState, now: number): number {
  return Math.max(0, Math.ceil((state.durationSec * 1000 - elapsedMs(state, now)) / 1000));
}

export function isTimeUp(state: TimerState, now: number): boolean {
  return remainingSecFor(state, now) === 0;
}

/** À appeler à chaque battement : enregistre la dernière heure vue et détecte un recul d'horloge. */
export function tick(state: TimerState, now: number): { state: TimerState; clockBack: boolean } {
  const back = now < state.lastSeen;
  return {
    state: { ...state, lastSeen: Math.max(state.lastSeen, now), clockBackMs: back ? state.clockBackMs + (state.lastSeen - now) : state.clockBackMs },
    clockBack: back,
  };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (!state.allowPause || state.pausedAt !== null) return state;
  return { ...state, pausedAt: effectiveNow(state, now), lastSeen: effectiveNow(state, now) };
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.pausedAt === null) return state;
  const eff = effectiveNow(state, now);
  return { ...state, pausedAt: null, pausedMs: state.pausedMs + Math.max(0, eff - state.pausedAt), lastSeen: eff };
}

export type TimeLevel = 'ok' | 'warning' | 'urgent';
export function timeLevel(remainingSec: number, durationSec: number): TimeLevel {
  const ratio = durationSec > 0 ? remainingSec / durationSec : 1;
  if (ratio <= 0.1 || remainingSec <= 60) return 'urgent';
  if (ratio <= 0.25) return 'warning';
  return 'ok';
}

export function formatHms(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
}

// ---------- Évènements d'intégrité ----------
export type IntegrityEvent = { kind: 'leave' | 'return' | 'clock_back' | 'resume' | 'pause'; at: number };

export function summarizeEvents(events: IntegrityEvent[]): { leaves: number; awayMs: number; clockBacks: number; resumes: number } {
  let leaves = 0;
  let awayMs = 0;
  let clockBacks = 0;
  let resumes = 0;
  let leftAt: number | null = null;
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.kind === 'leave') {
      leaves += 1;
      leftAt = e.at;
    } else if (e.kind === 'return' && leftAt !== null) {
      awayMs += Math.max(0, e.at - leftAt);
      leftAt = null;
    } else if (e.kind === 'clock_back') clockBacks += 1;
    else if (e.kind === 'resume') resumes += 1;
  }
  return { leaves, awayMs, clockBacks, resumes };
}
