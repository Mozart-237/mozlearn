import { INITIAL_REVIEW, REVIEW_QUALITY, nextDueAt, sm2, type ReviewState } from '../learning/algorithms';

// Une erreur du carnet et sa programmation de révision (répétition espacée SM-2)
export type NotebookState = ReviewState & {
  wrongCount: number;
  dueAt: number; // ms
  mastered: boolean;
};

const DAY = 86400000;
export const MASTERED_AFTER_DAYS = 21;
export const MASTERED_MIN_REPS = 3;

// Nouvelle erreur, ou erreur répétée : on remet l'élève dessus dès demain
export function onWrongAnswer(prev: NotebookState | null, now: number): NotebookState {
  const base: ReviewState = prev
    ? { ease: prev.ease, intervalDays: prev.intervalDays, reps: prev.reps, lapses: prev.lapses }
    : INITIAL_REVIEW;
  const next = sm2(base, REVIEW_QUALITY.again);
  return {
    ease: next.ease,
    intervalDays: next.intervalDays,
    reps: 0,
    lapses: prev ? next.lapses : 0,
    wrongCount: (prev?.wrongCount ?? 0) + 1,
    dueAt: now + DAY,
    mastered: false,
  };
}

// Révision : bonne réponse -> l'intervalle s'allonge ; mauvaise -> retour à demain
export function onReview(state: NotebookState, correct: boolean, now: number): NotebookState {
  const quality = correct ? REVIEW_QUALITY.good : REVIEW_QUALITY.again;
  const next = sm2(state, quality);
  return {
    ...next,
    wrongCount: state.wrongCount + (correct ? 0 : 1),
    dueAt: nextDueAt(now, next.intervalDays),
    mastered: correct && next.reps >= MASTERED_MIN_REPS && next.intervalDays >= MASTERED_AFTER_DAYS,
  };
}

export function isDue(state: Pick<NotebookState, 'dueAt' | 'mastered'>, now: number): boolean {
  return !state.mastered && state.dueAt <= now;
}
