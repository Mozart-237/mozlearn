// Analyse après l'épreuve : temps par question, questions sautées, erreurs d'étourderie, gain potentiel par chapitre,
// plan de rattrapage et rang local. Logique pure.
import { classifyError, summarizeErrors, type ErrorType } from '../scoring/errors';
import { percentile, type QuestionStatus } from '../scoring/grading';

export type AnalysisEntry = {
  questionId: string;
  paperId: string;
  topicId: string;
  kind: string;
  difficulty: number;
  status: QuestionStatus;
  score: number;
  maxScore: number;
  timeMs: number;
  /** durée attendue pour cette question (ms) */
  expectedMs: number;
  answered: boolean;
  flagged: boolean;
};

export type PaperWeight = { paperId: string; coefficient: number; maxScore: number; rawMax: number };

const BASE_MS: Record<string, number> = { true_false: 30000, single: 45000, multiple: 60000, short_text: 60000, numeric: 90000, essay: 600000 };

export function expectedMsFor(kind: string, difficulty: number, timeLimitSec?: number | null): number {
  if (timeLimitSec && timeLimitSec > 0) return timeLimitSec * 1000;
  const level = Math.min(5, Math.max(1, difficulty));
  return Math.round((BASE_MS[kind] ?? 60000) * (1 + 0.25 * (level - 1)));
}

export type TopicGainRow = {
  topicId: string;
  lost: number; // points bruts perdus
  maxScore: number;
  wrong: number;
  blank: number;
  /** points gagnés sur la moyenne /20 si ce chapitre était maîtrisé */
  gainOnAverage: number;
  share: number; // part du gain total, 0 à 1
};

export type PostExamAnalysis = {
  total: number;
  answered: number;
  skipped: string[]; // questions sans réponse
  flaggedUnanswered: string[];
  avgTimeMs: number;
  slowest: { questionId: string; timeMs: number }[]; // 3 plus longues
  overTime: string[]; // questions où le temps dépasse 1,6 fois l'attendu
  errors: Record<ErrorType, number>;
  errorByQuestion: Record<string, ErrorType>;
  /** erreurs rapides sur un chapitre maîtrisé = étourderies probables */
  carelessIds: string[];
  byTopic: TopicGainRow[];
  totalGain: number;
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function analyzeExam(
  entries: AnalysisEntry[],
  papers: PaperWeight[],
  mastery: Record<string, number>,
): PostExamAnalysis {
  const weights = new Map(papers.map((p) => [p.paperId, p]));
  const totalCoef = papers.reduce((s, p) => s + p.coefficient, 0) || 1;
  const skipped = entries.filter((e) => !e.answered).map((e) => e.questionId);
  const flaggedUnanswered = entries.filter((e) => !e.answered && e.flagged).map((e) => e.questionId);
  const answeredEntries = entries.filter((e) => e.answered);
  const avgTimeMs = answeredEntries.length ? Math.round(answeredEntries.reduce((s, e) => s + e.timeMs, 0) / answeredEntries.length) : 0;
  const slowest = [...answeredEntries].sort((a, b) => b.timeMs - a.timeMs).slice(0, 3).map((e) => ({ questionId: e.questionId, timeMs: e.timeMs }));
  const overTime = answeredEntries.filter((e) => e.expectedMs > 0 && e.timeMs / e.expectedMs > 1.6).map((e) => e.questionId);

  const errorByQuestion: Record<string, ErrorType> = {};
  const types: (ErrorType | null)[] = [];
  for (const e of entries) {
    const type = classifyError({
      result: { questionId: e.questionId, status: e.status, score: e.score, maxScore: e.maxScore },
      timeMs: e.timeMs,
      expectedMs: e.expectedMs,
      topicMastery: mastery[e.topicId] ?? 0.3,
    });
    types.push(type);
    if (type) errorByQuestion[e.questionId] = type;
  }
  const carelessIds = Object.entries(errorByQuestion).filter(([, t]) => t === 'careless' || t === 'hasty').map(([id]) => id);

  const topics = new Map<string, TopicGainRow>();
  for (const e of entries) {
    const row = topics.get(e.topicId) ?? { topicId: e.topicId, lost: 0, maxScore: 0, wrong: 0, blank: 0, gainOnAverage: 0, share: 0 };
    const lost = Math.max(0, e.maxScore - e.score);
    row.lost += lost;
    row.maxScore += e.maxScore;
    if (e.status === 'wrong' || e.status === 'partial') row.wrong += 1;
    if (e.status === 'blank') row.blank += 1;
    const w = weights.get(e.paperId);
    if (w && w.rawMax > 0) row.gainOnAverage += (lost / w.rawMax) * 20 * (w.coefficient / totalCoef);
    topics.set(e.topicId, row);
  }
  const rows = [...topics.values()].filter((r) => r.lost > 0).map((r) => ({ ...r, lost: r1(r.lost), gainOnAverage: r2(r.gainOnAverage) }));
  const totalGain = rows.reduce((s, r) => s + r.gainOnAverage, 0);
  rows.forEach((r) => {
    r.share = totalGain > 0 ? r.gainOnAverage / totalGain : 0;
  });
  rows.sort((a, b) => b.gainOnAverage - a.gainOnAverage || b.lost - a.lost);

  return {
    total: entries.length,
    answered: answeredEntries.length,
    skipped,
    flaggedUnanswered,
    avgTimeMs,
    slowest,
    overTime,
    errors: summarizeErrors(types),
    errorByQuestion,
    carelessIds,
    byTopic: rows,
    totalGain: r2(totalGain),
  };
}

// ---------- Plan de rattrapage ----------
export type RemedialItem = {
  topicId: string;
  priority: number;
  minutes: number;
  gainOnAverage: number;
  steps: ('lesson' | 'quiz' | 'errors')[];
};

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** Répartit un budget de minutes entre les chapitres qui font perdre le plus, du plus au moins rentable. */
export function buildRemedialPlan(byTopic: TopicGainRow[], budgetMinutes: number = 120, maxItems: number = 5): RemedialItem[] {
  const top = byTopic.slice(0, Math.max(1, maxItems));
  const total = top.reduce((s, r) => s + r.gainOnAverage, 0);
  return top.map((r, i) => ({
    topicId: r.topicId,
    priority: i + 1,
    minutes: round5(total > 0 ? (r.gainOnAverage / total) * budgetMinutes : budgetMinutes / top.length),
    gainOnAverage: r.gainOnAverage,
    steps: r.blank > r.wrong ? ['lesson', 'quiz'] : ['errors', 'quiz'],
  }));
}

// ---------- Rang local (seulement parmi les essais de l'élève) ----------
export const MIN_LOCAL_COHORT = 3;

export type LocalRank = {
  /** nombre d'essais précédents sur ce concours */
  cohortSize: number;
  /** null tant qu'il y a moins de MIN_LOCAL_COHORT essais : on n'invente pas de rang */
  percentile: number | null;
  best: number | null;
  isBest: boolean;
  /** différence avec l'essai précédent */
  deltaPrevious: number | null;
};

export function localRank(average: number, previousAverages: number[]): LocalRank {
  const n = previousAverages.length;
  const best = n ? Math.max(...previousAverages) : null;
  return {
    cohortSize: n,
    percentile: n >= MIN_LOCAL_COHORT ? percentile(average, previousAverages) : null,
    best,
    isBest: best === null || average > best,
    deltaPrevious: n ? r2(average - previousAverages[0]) : null,
  };
}
