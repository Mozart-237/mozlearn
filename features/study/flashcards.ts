// Flashcards : répétition espacée (SM-2 de features/learning/algorithms.ts). Logique pure.
import { INITIAL_REVIEW, REVIEW_QUALITY, nextDueAt, sm2, type ReviewState } from '../learning/algorithms';

export type Rating = keyof typeof REVIEW_QUALITY; // again | hard | good | easy
export type CardState = ReviewState & { dueAt: number; lastReviewAt: number | null };
export type CardWithState = { id: string; topicId: string; front: string; back: string; state: CardState | null };

export const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy'];

export function reviewCard(prev: CardState | null, rating: Rating, now: number): CardState {
  const base: ReviewState = prev ?? INITIAL_REVIEW;
  const next = sm2(base, REVIEW_QUALITY[rating]);
  // « à revoir » : on repose la carte dans la même séance (dans 10 minutes) au lieu d'attendre demain
  const dueAt = rating === 'again' ? now + 10 * 60 * 1000 : nextDueAt(now, next.intervalDays);
  return { ...next, dueAt, lastReviewAt: now };
}

export function isCardDue(state: CardState | null, now: number): boolean {
  return state !== null && state.dueAt <= now;
}

// Séance : d'abord les cartes échues (les plus en retard en premier), puis quelques nouvelles
export function pickSession(cards: CardWithState[], now: number, opts: { newLimit?: number; max?: number } = {}): CardWithState[] {
  const newLimit = opts.newLimit ?? 10;
  const max = opts.max ?? 30;
  const due = cards.filter((c) => c.state && c.state.dueAt <= now).sort((a, b) => (a.state!.dueAt - b.state!.dueAt));
  const fresh = cards.filter((c) => !c.state).slice(0, newLimit);
  return [...due, ...fresh].slice(0, max);
}

// Intervalle que produirait chaque bouton (affiché sous le bouton)
export function previewIntervals(prev: CardState | null, now: number): Record<Rating, number> {
  const out = {} as Record<Rating, number>;
  for (const r of RATINGS) out[r] = Math.max(0, Math.round((reviewCard(prev, r, now).dueAt - now) / 60000));
  return out;
}

export function formatInterval(minutes: number): { unit: 'min' | 'h' | 'd'; value: number } {
  if (minutes < 60) return { unit: 'min', value: Math.max(1, minutes) };
  if (minutes < 60 * 24) return { unit: 'h', value: Math.round(minutes / 60) };
  return { unit: 'd', value: Math.round(minutes / (60 * 24)) };
}
