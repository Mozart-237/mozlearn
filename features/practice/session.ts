// Logique pure d'une séance d'exercices (sans base de données ni écran) : facile à tester.
import type { QuestionKind, QuestionStatus } from '../scoring/grading';

export type DifficultyBand = 'all' | 'easy' | 'medium' | 'hard';

export const COUNT_CHOICES = [5, 10, 20] as const;

// Niveaux de difficulté (1 à 5) couverts par chaque tranche
export function difficultyRange(band: DifficultyBand): [number, number] {
  if (band === 'easy') return [1, 2];
  if (band === 'medium') return [3, 3];
  if (band === 'hard') return [4, 5];
  return [1, 5];
}

export function parseBand(value: string | undefined | null): DifficultyBand {
  return value === 'easy' || value === 'medium' || value === 'hard' ? value : 'all';
}

export function parseCount(value: string | undefined | null, fallback = 10): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : fallback;
}

// Mélange de Fisher-Yates ; `rand` peut être remplacé dans les tests
export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickRandom<T>(pool: readonly T[], count: number, rand: () => number = Math.random): T[] {
  return shuffle(pool, rand).slice(0, Math.max(0, count));
}

const BASE_SECONDS: Record<QuestionKind, number> = {
  true_false: 30,
  single: 45,
  multiple: 60,
  short_text: 60,
  numeric: 90,
  essay: 600,
};

// Durée conseillée d'une séance chronométrée : plus la question est difficile, plus on laisse de temps.
export function suggestedDurationSec(questions: { kind: QuestionKind; difficulty: number }[]): number {
  let total = 0;
  for (const q of questions) {
    const level = Math.min(5, Math.max(1, q.difficulty));
    total += BASE_SECONDS[q.kind] * (1 + 0.25 * (level - 1));
  }
  return Math.max(30, Math.ceil(total / 30) * 30);
}

export function remainingSec(startedAt: number, now: number, durationSec: number): number {
  return Math.max(0, durationSec - Math.floor((now - startedAt) / 1000));
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

// ---------- Bilan de séance (4.9) ----------
export type SessionEntry = {
  questionId: string;
  topicId: string;
  difficulty: number;
  status: QuestionStatus;
  score: number;
  maxScore: number;
  timeMs: number;
  skipped: boolean; // l'élève a passé la question ou le temps s'est écoulé
};

export type TopicGain = { topicId: string; lost: number; maxScore: number; wrong: number; blank: number };

export type SessionSummary = {
  total: number;
  correct: number;
  partial: number;
  wrong: number;
  skipped: number;
  score: number;
  maxScore: number;
  percent: number; // 0 à 100
  totalTimeMs: number;
  avgTimeMs: number; // moyenne sur les questions répondues
  slowestQuestionId: string | null;
  byTopic: TopicGain[]; // points perdus par thème, du plus au moins important
};

const round1 = (v: number) => Math.round(v * 10) / 10;

export function summarizeSession(entries: SessionEntry[]): SessionSummary {
  let correct = 0;
  let partial = 0;
  let wrong = 0;
  let skipped = 0;
  let score = 0;
  let maxScore = 0;
  let totalTimeMs = 0;
  let answeredTimeMs = 0;
  let answered = 0;
  let slowest: SessionEntry | null = null;
  const topics = new Map<string, TopicGain>();

  for (const e of entries) {
    score += e.score;
    maxScore += e.maxScore;
    totalTimeMs += e.timeMs;
    if (e.status === 'correct') correct += 1;
    else if (e.status === 'partial') partial += 1;
    else if (e.status === 'wrong') wrong += 1;
    if (e.status === 'blank' || e.skipped) skipped += 1;
    if (e.status !== 'blank' && !e.skipped) {
      answered += 1;
      answeredTimeMs += e.timeMs;
      if (!slowest || e.timeMs > slowest.timeMs) slowest = e;
    }
    const lost = Math.max(0, e.maxScore - e.score);
    const gain = topics.get(e.topicId) ?? { topicId: e.topicId, lost: 0, maxScore: 0, wrong: 0, blank: 0 };
    gain.lost += lost;
    gain.maxScore += e.maxScore;
    if (e.status === 'wrong' || e.status === 'partial') gain.wrong += 1;
    if (e.status === 'blank' || e.skipped) gain.blank += 1;
    topics.set(e.topicId, gain);
  }

  return {
    total: entries.length,
    correct,
    partial,
    wrong,
    skipped,
    score: round1(score),
    maxScore: round1(maxScore),
    percent: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
    totalTimeMs,
    avgTimeMs: answered > 0 ? Math.round(answeredTimeMs / answered) : 0,
    slowestQuestionId: slowest ? slowest.questionId : null,
    byTopic: [...topics.values()]
      .filter((g) => g.lost > 0)
      .map((g) => ({ ...g, lost: round1(g.lost) }))
      .sort((a, b) => b.lost - a.lost),
  };
}
