// Lot c2 : méthodologie. Textes pédagogiques généraux (i18n, « non relu ») ; calculs purs ci-dessous.
export const METHOD_CATS = ['memo', 'time', 'qcm', 'writing', 'stress', 'types'] as const;
export type MethodCat = (typeof METHOD_CATS)[number];
export const METHOD_ITEMS: { id: string; cat: MethodCat; icon: string }[] = [
  { id: 'active_recall', cat: 'memo', icon: 'help-circle-outline' },
  { id: 'spacing', cat: 'memo', icon: 'calendar-outline' },
  { id: 'feynman', cat: 'memo', icon: 'chatbubble-ellipses-outline' },
  { id: 'mindmap', cat: 'memo', icon: 'git-network-outline' },
  { id: 'time_budget', cat: 'time', icon: 'timer-outline' },
  { id: 'skip_return', cat: 'time', icon: 'play-skip-forward-outline' },
  { id: 'final_check', cat: 'time', icon: 'eye-outline' },
  { id: 'elimination', cat: 'qcm', icon: 'close-circle-outline' },
  { id: 'negative_marks', cat: 'qcm', icon: 'remove-circle-outline' },
  { id: 'read_options', cat: 'qcm', icon: 'list-outline' },
  { id: 'copy_structure', cat: 'writing', icon: 'document-text-outline' },
  { id: 'copy_layout', cat: 'writing', icon: 'reader-outline' },
  { id: 'breathing', cat: 'stress', icon: 'leaf-outline' },
  { id: 'sleep', cat: 'stress', icon: 'moon-outline' },
  { id: 'exam_day', cat: 'stress', icon: 'sunny-outline' },
  { id: 'type_math', cat: 'types', icon: 'calculator-outline' },
  { id: 'type_essay', cat: 'types', icon: 'create-outline' },
  { id: 'type_oral', cat: 'types', icon: 'mic-outline' },
  { id: 'type_psycho', cat: 'types', icon: 'extension-puzzle-outline' },
];
export const itemsOf = (cat: MethodCat) => METHOD_ITEMS.filter((i) => i.cat === cat);

/** Espérance de gain d'une réponse au hasard. penalty = points retirés par mauvaise réponse (valeur du règlement du concours, saisie par la personne). */
export function qcmGuess(options: number, eliminated: number, penalty: number): { chance: number; expected: number; advice: 'guess' | 'neutral' | 'skip' } | null {
  if (!Number.isInteger(options) || !Number.isInteger(eliminated) || options < 2 || eliminated < 0 || eliminated > options - 1 || !(penalty >= 0)) return null;
  const chance = 1 / (options - eliminated);
  const expected = chance - (1 - chance) * penalty;
  const eps = 1e-9;
  return { chance, expected, advice: expected > eps ? 'guess' : expected < -eps ? 'skip' : 'neutral' };
}

/** Budget de temps : secondes par question et minutes gardées pour la relecture. */
export function timeBudget(totalMin: number, questions: number, reviewPct: number): { perQuestionSec: number; reviewMin: number; checkpoints: { at: number; minute: number }[] } | null {
  if (!(totalMin > 0) || !Number.isInteger(questions) || questions < 1 || !(reviewPct >= 0 && reviewPct < 100)) return null;
  const reviewMin = (totalMin * reviewPct) / 100;
  const work = totalMin - reviewMin;
  const perQuestionSec = (work * 60) / questions;
  const checkpoints = [25, 50, 75, 100].map((p) => ({ at: Math.ceil((questions * p) / 100), minute: Math.round(((work * p) / 100) * 10) / 10 }));
  return { perQuestionSec, reviewMin, checkpoints };
}
