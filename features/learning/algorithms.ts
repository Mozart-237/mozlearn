// ---------- Révision espacée (méthode SM-2) ----------

export type ReviewState = {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
};

export const INITIAL_REVIEW: ReviewState = {
  ease: 2.5,
  intervalDays: 0,
  reps: 0,
  lapses: 0,
};

// Boutons de l'écran de flashcards -> qualité de la réponse
export const REVIEW_QUALITY = {
  again: 1, // à revoir
  hard: 3, // difficile
  good: 4, // bien
  easy: 5, // facile
} as const;

export function sm2(state: ReviewState, quality: number): ReviewState {
  if (quality < 3) {
    return {
      ease: Math.max(1.3, state.ease - 0.2),
      intervalDays: 1,
      reps: 0,
      lapses: state.lapses + 1,
    };
  }
  const gap = 5 - quality;
  const ease = Math.max(1.3, state.ease + (0.1 - gap * (0.08 + gap * 0.02)));
  const reps = state.reps + 1;
  const intervalDays =
    reps === 1 ? 1 : reps === 2 ? 6 : Math.round(state.intervalDays * ease);
  return { ease, intervalDays, reps, lapses: state.lapses };
}

export function nextDueAt(nowMs: number, intervalDays: number): number {
  return nowMs + intervalDays * 86400000;
}

// ---------- Niveau de maîtrise d'un thème ----------

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

// Moyenne glissante : une bonne réponse à une question difficile compte plus
export function updateMastery(
  previous: number,
  correct: boolean,
  difficulty: number = 3,
): number {
  const weight = 0.12 + 0.03 * Math.min(5, Math.max(1, difficulty));
  const target = correct ? 1 : 0;
  return clamp01(previous + weight * (target - previous));
}

// Plus le niveau est faible, plus le thème revient vite
export function nextTopicReviewDays(mastery: number): number {
  return Math.max(1, Math.round(1 + clamp01(mastery) * 13));
}
