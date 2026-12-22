// Logique pure de l'espace parent (sans React ni Expo). Principe : le plus protecteur par défaut, minimisation des données.
export const INVITE_TTL_MS = 7 * 24 * 3600_000;
export const SCOPES = ['progress', 'time', 'weekly_report', 'alerts'] as const;
export type Scope = (typeof SCOPES)[number];
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O/1/I

export function generateInviteCode(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length) % ALPHABET.length];
  return s;
}
export const normalizeCode = (raw: string): string => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isValidCode = (raw: string): boolean => { const c = normalizeCode(raw); return c.length === 8 && [...c].every((ch) => ALPHABET.includes(ch)); };
export const formatCode = (c: string): string => `${c.slice(0, 4)}-${c.slice(4)}`;

/** Accords requis selon l'âge : l'enfant accepte toujours ; le parent aussi (accord déclaré ou serveur). */
export const consentsNeeded = (minor: boolean) => ({ child: true, guardian: true, childCanRevoke: !minor, guardianCanSetRules: minor });

export type Rules = { dailyLimitMin: number | null; quietStartMin: number | null; quietEndMin: number | null; inactivityDays: number | null };
export const EMPTY_RULES: Rules = { dailyLimitMin: null, quietStartMin: null, quietEndMin: null, inactivityDays: null };

export function validateRules(r: Rules): boolean {
  const inRange = (v: number | null, lo: number, hi: number) => v === null || (Number.isInteger(v) && v >= lo && v <= hi);
  if (!inRange(r.dailyLimitMin, 15, 720) || !inRange(r.quietStartMin, 0, 1439) || !inRange(r.quietEndMin, 0, 1439) || !inRange(r.inactivityDays, 1, 30)) return false;
  return (r.quietStartMin === null) === (r.quietEndMin === null) && r.quietStartMin !== r.quietEndMin;
}
export const quietLength = (r: Rules): number => (r.quietStartMin === null || r.quietEndMin === null ? 0 : (r.quietEndMin - r.quietStartMin + 1440) % 1440);
/** Plage horaire de repos (peut passer minuit). */
export function inQuietHours(nowMin: number, r: Rules): boolean {
  if (r.quietStartMin === null || r.quietEndMin === null) return false;
  return (nowMin - r.quietStartMin + 1440) % 1440 < quietLength(r);
}
/** Une règle est « plus lâche » si elle supprime ou réduit une restriction (limite de temps, plage de repos). */
export function isLooser(old: Rules, next: Rules): boolean {
  if (old.dailyLimitMin !== null && (next.dailyLimitMin === null || next.dailyLimitMin > old.dailyLimitMin)) return true;
  return quietLength(next) < quietLength(old);
}

export type ScreenState = 'free' | 'ok' | 'near' | 'limit' | 'quiet';
export function screenState(usedMin: number, nowMin: number, r: Rules): { state: ScreenState; leftMin: number | null } {
  if (inQuietHours(nowMin, r)) return { state: 'quiet', leftMin: null };
  if (r.dailyLimitMin === null) return { state: 'free', leftMin: null };
  const left = Math.max(0, r.dailyLimitMin - usedMin);
  return { state: left === 0 ? 'limit' : usedMin >= r.dailyLimitMin * 0.8 ? 'near' : 'ok', leftMin: left };
}

/** Alerte d'inactivité : aucun jour actif sur les `days` derniers jours. */
export const inactivityAlert = (activeDaysInWindow: number, days: number | null): boolean => days !== null && activeDaysInWindow === 0;

export type WeeklyData = { answered: number; correct: number; lessonsDone: number; cardsReviewed: number; activeDays: number; studyMin: number };
export type SharedReport = { progress?: { answered: number; accuracyPct: number | null; lessonsDone: number; cardsReviewed: number; activeDays: number }; time?: { studyMin: number } };
/** Minimisation : seules les catégories partagées entrent dans le rapport ; aucun contenu de réponse, aucune note brute. */
export function shapeReport(d: WeeklyData, enabled: ReadonlySet<Scope>): SharedReport {
  const out: SharedReport = {};
  if (enabled.has('progress')) out.progress = { answered: d.answered, accuracyPct: d.answered > 0 ? Math.round((d.correct / d.answered) * 100) : null, lessonsDone: d.lessonsDone, cardsReviewed: d.cardsReviewed, activeDays: d.activeDays };
  if (enabled.has('time')) out.time = { studyMin: d.studyMin };
  return out;
}

/** « HH:MM » ↔ minutes depuis minuit ; null si invalide. */
export function parseHm(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim()); if (!m) return null;
  const h = Number(m[1]); const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}
export const formatHm = (min: number | null): string => (min === null ? '' : `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
