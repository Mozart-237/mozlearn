// Logique pure du bien-être (lot j). Aucun diagnostic : repérage de signes et orientation uniquement.
export const MOODS = [1, 2, 3, 4, 5] as const;

/** Cycle de respiration guidée (secondes). Sans audio : animation et texte seulement. */
export const BREATH_PATTERNS = {
  calm: { inhale: 4, hold: 0, exhale: 6 },
  box: { inhale: 4, hold: 4, exhale: 4 },
} as const;
export type BreathPattern = keyof typeof BREATH_PATTERNS;
export type BreathPhase = 'inhale' | 'hold' | 'exhale';
export function breathSegments(p: BreathPattern): { phase: BreathPhase; sec: number }[] {
  const c = BREATH_PATTERNS[p];
  const segs: { phase: BreathPhase; sec: number }[] = [{ phase: 'inhale', sec: c.inhale }];
  if (c.hold > 0) segs.push({ phase: 'hold', sec: c.hold });
  segs.push({ phase: 'exhale', sec: c.exhale });
  if (p === 'box') segs.push({ phase: 'hold', sec: c.hold });
  return segs;
}
export function breathPhase(p: BreathPattern, elapsedSec: number): { phase: BreathPhase; left: number } {
  const segs = breathSegments(p); const cycle = segs.reduce((a, x) => a + x.sec, 0);
  let t = ((elapsedSec % cycle) + cycle) % cycle;
  for (const sg of segs) { if (t < sg.sec) return { phase: sg.phase, left: Math.ceil(sg.sec - t) }; t -= sg.sec; }
  return { phase: 'inhale', left: segs[0].sec };
}

export type Load = { studyMinutes7d: number; goalMinutes7d: number | null; lateSessions7d: number; studyMinutesToday: number; dailyLimitMin: number | null };
export type Sleep = { avgHours: number | null; nights: number };
export type AlertKind = 'overload' | 'late_nights' | 'short_sleep' | 'screen_limit';

/** Alertes tirées UNIQUEMENT des données saisies ou mesurées pour la personne ; aucun seuil médical affiché comme diagnostic. */
export function wellbeingAlerts(load: Load, sleep: Sleep): AlertKind[] {
  const out: AlertKind[] = [];
  if (load.goalMinutes7d && load.goalMinutes7d > 0 && load.studyMinutes7d > load.goalMinutes7d * 1.5) out.push('overload');
  if (load.lateSessions7d >= 3) out.push('late_nights');
  if (sleep.nights >= 3 && sleep.avgHours != null && sleep.avgHours < 6) out.push('short_sleep');
  if (load.dailyLimitMin && load.studyMinutesToday > load.dailyLimitMin) out.push('screen_limit');
  return out;
}
/** Séance nocturne = démarrée entre 23 h et 5 h (heure locale). */
export const isLateHour = (h: number) => h >= 23 || h < 5;

// ---- Repérage de détresse : questions simples, jamais un diagnostic ----
export const SCREEN_QUESTIONS = ['hopeless', 'noInterest', 'sleepEat', 'overwhelmed', 'alone', 'selfHarm'] as const;
export type ScreenKey = (typeof SCREEN_QUESTIONS)[number];
export type ScreenLevel = 'none' | 'watch' | 'support';
/** Toute réponse oui à « selfHarm » ou au moins 3 signes => orientation vers de l'aide ; 1-2 signes => attention. */
export function screenLevel(answers: Partial<Record<ScreenKey, boolean>>): { level: ScreenLevel; signals: number } {
  const signals = SCREEN_QUESTIONS.filter((k) => answers[k] === true).length;
  if (answers.selfHarm === true || signals >= 3) return { level: 'support', signals };
  return { level: signals > 0 ? 'watch' : 'none', signals };
}
/** Tendance récente d'humeur : moyenne des N derniers check-ins (null si aucune donnée). */
export function moodAverage(moods: number[]): number | null {
  return moods.length ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : null;
}
export function lowMoodStreak(recent: number[]): boolean {
  return recent.length >= 3 && recent.slice(0, 3).every((m) => m <= 2);
}

export type HelpResource = { id: string; countryId: string | null; label: string; contact: string | null; url: string | null; verified: boolean; source: 'config' | 'user' };
/** Valide une configuration propriétaire : aucune ressource par défaut ; contact/url optionnels, non vérifiés tant qu'une personne ne valide pas. */
export function parseHelpResources(json: unknown): HelpResource[] {
  const list = (json as { resources?: unknown })?.resources;
  if (!Array.isArray(list)) return [];
  const out: HelpResource[] = [];
  for (const r of list) {
    const o = r as Record<string, unknown>;
    if (!o || typeof o.label !== 'string' || !o.label.trim() || typeof o.id !== 'string') continue;
    const s = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null);
    out.push({ id: o.id, countryId: s(o.countryId), label: o.label.trim().slice(0, 120), contact: s(o.contact), url: s(o.url), verified: o.verified === true, source: 'config' });
  }
  return out;
}
