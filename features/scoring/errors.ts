import type { QuestionResult } from './grading';

// gap = lacune de connaissance, hasty = réponse trop rapide,
// slow = trop de temps perdu, careless = étourderie
export type ErrorType = 'gap' | 'hasty' | 'slow' | 'careless';

export function classifyError(input: {
  result: QuestionResult;
  timeMs: number;
  expectedMs: number;
  topicMastery: number;
}): ErrorType | null {
  if (input.result.status !== 'wrong') return null;
  if (input.topicMastery < 0.4) return 'gap';
  const ratio = input.expectedMs > 0 ? input.timeMs / input.expectedMs : 1;
  if (ratio < 0.4) return 'hasty';
  if (ratio > 1.6) return 'slow';
  return 'careless';
}

export function summarizeErrors(
  types: (ErrorType | null)[],
): Record<ErrorType, number> {
  const summary: Record<ErrorType, number> = {
    gap: 0,
    hasty: 0,
    slow: 0,
    careless: 0,
  };
  for (const type of types) {
    if (type) summary[type] += 1;
  }
  return summary;
}

// ---------- Typologie à trois catégories (lot l) ----------
// careless = étourderie (réponse trop rapide ou erreur malgré un thème maîtrisé), gap = lacune, time = gestion du temps.
export type ErrorCategory = 'careless' | 'gap' | 'time';
export const ERROR_CATEGORIES: ErrorCategory[] = ['careless', 'gap', 'time'];

export function toCategory(type: ErrorType): ErrorCategory {
  if (type === 'gap') return 'gap';
  if (type === 'slow') return 'time';
  return 'careless';
}

export type AnswerFacts = {
  answerId: string;
  topicId: string;
  isCorrect: boolean | null;
  blank: boolean;
  timeMs: number | null;
  expectedMs: number | null;
  topicMastery: number | null;
};

/** Classe une réponse à partir des tentatives existantes. null = pas une erreur, ou données insuffisantes (jamais de devinette). */
export function categorizeAnswer(a: AnswerFacts): ErrorCategory | null {
  if (a.isCorrect !== false || a.blank) return null;
  if (a.topicMastery === null) return null;
  const type = classifyError({
    result: { questionId: a.answerId, status: 'wrong', score: 0, maxScore: 1 },
    timeMs: a.timeMs ?? 0,
    expectedMs: a.timeMs && a.expectedMs ? a.expectedMs : 0,
    topicMastery: a.topicMastery,
  });
  return type ? toCategory(type) : null;
}

export function summarizeCategories(cats: (ErrorCategory | null)[]): Record<ErrorCategory, number> {
  const out: Record<ErrorCategory, number> = { careless: 0, gap: 0, time: 0 };
  for (const c of cats) if (c) out[c] += 1;
  return out;
}

/** Conseil de travail selon la catégorie dominante ; null s'il n'y a aucune erreur classée. */
export function dominantCategory(s: Record<ErrorCategory, number>): ErrorCategory | null {
  const total = s.careless + s.gap + s.time;
  if (total === 0) return null;
  return ERROR_CATEGORIES.reduce((best, c) => (s[c] > s[best] ? c : best), ERROR_CATEGORIES[0]);
}
