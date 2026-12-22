// Lot c2 : logique pure de gamification (XP, niveaux, séries, badges, défis). Tout est calculé sur l'activité locale.
import { addDays, mondayOf } from '../adaptive/logic';

export const XP = { plan: { lesson: 20, quiz: 25, flashcards: 15, mock: 60, review: 15, rest: 0 } as Record<string, number>, attempt: 10, lesson: 15, method: 5, challenge: 30 };

/** XP cumulé nécessaire pour atteindre le niveau n : 50·n·(n-1) (niveau 2 : 100, niveau 3 : 300). */
export const xpForLevel = (n: number) => 50 * n * (n - 1);
export function levelFromXp(xp: number): { level: number; into: number; needed: number; ratio: number } {
  const x = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= x) level += 1;
  const into = x - xpForLevel(level);
  const needed = xpForLevel(level + 1) - xpForLevel(level);
  return { level, into, needed, ratio: needed ? into / needed : 0 };
}

/** Série = jours consécutifs d'activité ; aujourd'hui ne casse pas la série tant qu'il n'est pas fini. */
export function computeStreak(active: Set<string>, today: string): { current: number; best: number } {
  let current = 0;
  let cursor = today;
  for (let i = 0; i < 800; i++) {
    if (active.has(cursor)) current += 1;
    else if (cursor !== today) break;
    cursor = addDays(cursor, -1);
  }
  const days = [...active].sort();
  let best = 0, run = 0, prev = '';
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { current, best: Math.max(best, current) };
}

export type Stats = { xp: number; level: number; bestStreak: number; planDone: number; attempts: number; lessons: number; mastered: number; methodsRead: number; challengesDone: number; events: number };
export const BADGES: { code: string; icon: string; test: (s: Stats) => boolean }[] = [
  { code: 'first_step', icon: 'footsteps-outline', test: (s) => s.events >= 1 },
  { code: 'streak_3', icon: 'flame-outline', test: (s) => s.bestStreak >= 3 },
  { code: 'streak_7', icon: 'flame', test: (s) => s.bestStreak >= 7 },
  { code: 'streak_30', icon: 'bonfire-outline', test: (s) => s.bestStreak >= 30 },
  { code: 'level_5', icon: 'trending-up-outline', test: (s) => s.level >= 5 },
  { code: 'tasks_10', icon: 'checkmark-done-outline', test: (s) => s.planDone >= 10 },
  { code: 'first_attempt', icon: 'create-outline', test: (s) => s.attempts >= 1 },
  { code: 'lessons_5', icon: 'book-outline', test: (s) => s.lessons >= 5 },
  { code: 'mastered_5', icon: 'ribbon-outline', test: (s) => s.mastered >= 5 },
  { code: 'methods_5', icon: 'bulb-outline', test: (s) => s.methodsRead >= 5 },
  { code: 'challenges_3', icon: 'trophy-outline', test: (s) => s.challengesDone >= 3 },
];
export function newBadges(stats: Stats, earned: Set<string>): string[] {
  return BADGES.filter((b) => !earned.has(b.code) && b.test(stats)).map((b) => b.code);
}

export type WeekStats = { planDone: number; attempts: number; activeDays: number; methods: number };
export const CHALLENGES: { tpl: string; target: number; icon: string; value: (w: WeekStats) => number }[] = [
  { tpl: 'w_plan', target: 5, icon: 'checkbox-outline', value: (w) => w.planDone },
  { tpl: 'w_attempts', target: 3, icon: 'create-outline', value: (w) => w.attempts },
  { tpl: 'w_days', target: 4, icon: 'calendar-outline', value: (w) => w.activeDays },
  { tpl: 'w_method', target: 2, icon: 'bulb-outline', value: (w) => w.methods },
];
export const weekStartOf = mondayOf;
export function challengeState(tpl: string, w: WeekStats): { value: number; target: number; done: boolean; ratio: number } {
  const c = CHALLENGES.find((x) => x.tpl === tpl);
  if (!c) return { value: 0, target: 0, done: false, ratio: 0 };
  const value = c.value(w);
  return { value, target: c.target, done: value >= c.target, ratio: Math.min(1, value / c.target) };
}

// ---------- Classement et récompenses : contrat serveur (simulation tant qu'aucun serveur) ----------
export type RankEntry = { rank: number; label: string; xp: number; self: boolean };
export type Reward = { id: string; title: string; detail: string | null };
export interface GamifyTransport {
  leaderboard(self: { label: string; xp: number }): Promise<{ entries: RankEntry[]; simulated: boolean }>;
  rewards(): Promise<{ rewards: Reward[]; simulated: boolean }>;
}
