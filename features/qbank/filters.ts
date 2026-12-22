// Banque de questions : filtres, calibrage de difficulté et statuts de qualité. Logique pure.
export type QBankFilters = {
  subjectId: string | null;
  topicId: string | null;
  examId: string | null;
  difficulty: number | null; // 1 à 5
  minFrequency: number; // 0 = toutes
  review: 'all' | 'reviewed' | 'unreviewed';
  quality: QualityStatus | 'all';
  favoritesOnly: boolean;
  search: string;
};

export const EMPTY_QBANK_FILTERS: QBankFilters = {
  subjectId: null, topicId: null, examId: null, difficulty: null, minFrequency: 0,
  review: 'all', quality: 'all', favoritesOnly: false, search: '',
};

export const QUALITY_STATUSES = ['draft', 'in_review', 'approved', 'needs_fix', 'retired'] as const;
export type QualityStatus = (typeof QUALITY_STATUSES)[number];

const TRANSITIONS: Record<QualityStatus, QualityStatus[]> = {
  draft: ['in_review', 'retired'],
  in_review: ['approved', 'needs_fix', 'retired'],
  approved: ['needs_fix', 'retired'],
  needs_fix: ['in_review', 'retired'],
  retired: ['draft'],
};

export function canTransition(from: QualityStatus, to: QualityStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function parseQuality(v: string | null | undefined): QualityStatus | 'all' {
  return (QUALITY_STATUSES as readonly string[]).includes(v ?? '') ? (v as QualityStatus) : 'all';
}

export function activeFilterCount(f: QBankFilters): number {
  let n = 0;
  if (f.subjectId) n += 1;
  if (f.topicId) n += 1;
  if (f.examId) n += 1;
  if (f.difficulty) n += 1;
  if (f.minFrequency > 0) n += 1;
  if (f.review !== 'all') n += 1;
  if (f.quality !== 'all') n += 1;
  if (f.favoritesOnly) n += 1;
  if (f.search.trim()) n += 1;
  return n;
}

/** Échappe % et _ pour une recherche LIKE. */
export function likePattern(search: string): string {
  return `%${search.trim().toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

// ---------- Calibrage de difficulté sur les résultats observés ----------
export type CalibrationInput = { declared: number; answered: number; correct: number };
export type Calibration = {
  samples: number;
  successRate: number | null;
  /** difficulté observée de 1 (facile) à 5 (difficile), null si trop peu d'essais */
  observed: number | null;
  suggested: number | null;
  /** écart d'au moins 2 niveaux : à proposer à la relecture */
  mismatch: boolean;
};

export const MIN_CALIBRATION_SAMPLES = 5;

export function calibrateDifficulty(input: CalibrationInput, minSamples: number = MIN_CALIBRATION_SAMPLES): Calibration {
  if (input.answered < minSamples) {
    return { samples: input.answered, successRate: input.answered ? input.correct / input.answered : null, observed: null, suggested: null, mismatch: false };
  }
  const rate = input.correct / input.answered;
  const observed = Math.min(5, Math.max(1, 5 - Math.round(rate * 4)));
  return { samples: input.answered, successRate: rate, observed, suggested: observed, mismatch: Math.abs(observed - input.declared) >= 2 };
}
