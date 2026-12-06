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
