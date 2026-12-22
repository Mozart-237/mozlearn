// Lot c3 : minuteur Pomodoro de révision. Machine à états pure, fondée sur des horodatages (survit à la mise en veille).
export type Phase = 'focus' | 'short' | 'long';
export type PomoPrefs = { focusMin: number; shortMin: number; longMin: number; cycles: number };
export const DEFAULT_PREFS: PomoPrefs = { focusMin: 25, shortMin: 5, longMin: 15, cycles: 4 };
export const LIMITS = { focusMin: [5, 90], shortMin: [1, 30], longMin: [5, 60], cycles: [2, 8] } as const;

export function sanitizePrefs(p: Partial<PomoPrefs>): PomoPrefs {
  const c = (k: keyof PomoPrefs) => {
    const [lo, hi] = LIMITS[k];
    const v = Math.round(Number(p[k]));
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULT_PREFS[k];
  };
  return { focusMin: c('focusMin'), shortMin: c('shortMin'), longMin: c('longMin'), cycles: c('cycles') };
}

export type PomoState = {
  phase: Phase;
  /** numéro de la séance de travail en cours (1..cycles) */
  round: number;
  running: boolean;
  /** fin prévue (ms) quand running */
  endsAt: number | null;
  /** temps restant (ms) quand en pause / arrêté */
  remainingMs: number;
};

export const phaseMs = (phase: Phase, p: PomoPrefs) => (phase === 'focus' ? p.focusMin : phase === 'short' ? p.shortMin : p.longMin) * 60_000;
export const initialState = (p: PomoPrefs): PomoState => ({ phase: 'focus', round: 1, running: false, endsAt: null, remainingMs: phaseMs('focus', p) });
export function start(s: PomoState, now: number): PomoState { return s.running ? s : { ...s, running: true, endsAt: now + s.remainingMs }; }
export function pause(s: PomoState, now: number): PomoState {
  return s.running && s.endsAt !== null ? { ...s, running: false, endsAt: null, remainingMs: Math.max(0, s.endsAt - now) } : s;
}
export const remaining = (s: PomoState, now: number) => (s.running && s.endsAt !== null ? Math.max(0, s.endsAt - now) : s.remainingMs);
export const reset = (s: PomoState, p: PomoPrefs): PomoState => ({ ...s, running: false, endsAt: null, remainingMs: phaseMs(s.phase, p) });

/** Phase suivante (sans démarrer). Après `cycles` séances : pause longue puis retour à la séance 1. */
export function nextPhase(s: PomoState, p: PomoPrefs): PomoState {
  if (s.phase === 'focus') {
    const phase: Phase = s.round >= p.cycles ? 'long' : 'short';
    return { phase, round: s.round, running: false, endsAt: null, remainingMs: phaseMs(phase, p) };
  }
  const round = s.phase === 'long' ? 1 : s.round + 1;
  return { phase: 'focus', round, running: false, endsAt: null, remainingMs: phaseMs('focus', p) };
}
export const isDone = (s: PomoState, now: number) => s.running && remaining(s, now) <= 0;

export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
