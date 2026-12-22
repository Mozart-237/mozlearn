import type { GradableQuestion, QuestionKind, UserAnswer } from '../scoring/grading';

// Une question prête à être affichée (textes déjà dans la langue de l'élève)
export type QuestionData = {
  id: string;
  topicId: string;
  kind: QuestionKind;
  statement: string;
  explanation: string;
  points: number;
  difficulty: number;
  frequency: number; // 0 = inconnue, 1 = rare, 2 = fréquente, 3 = très fréquente au concours
  choices: { id: string; label: string; correct: boolean }[];
  answerKey: AnswerKey | null;
  reviewed: boolean;
};

// Réponse attendue des questions sans choix : { "numeric": 28.27, "tolerance": 0.01 } ou { "accepted": ["Dakar"] }
export type AnswerKey = { numeric?: number; tolerance?: number; accepted?: string[] };

export function parseAnswerKey(json: string | null): AnswerKey | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as Record<string, unknown>;
    const key: AnswerKey = {};
    if (typeof v.numeric === 'number') key.numeric = v.numeric;
    if (typeof v.tolerance === 'number') key.tolerance = v.tolerance;
    if (Array.isArray(v.accepted)) key.accepted = v.accepted.filter((x): x is string => typeof x === 'string');
    return key;
  } catch {
    return null;
  }
}

export function toGradable(q: QuestionData): GradableQuestion {
  return {
    id: q.id,
    kind: q.kind,
    points: q.points,
    correctChoiceIds: q.choices.filter((c) => c.correct).map((c) => c.id),
    numericAnswer: q.answerKey?.numeric,
    numericTolerance: q.answerKey?.tolerance,
    acceptedTexts: q.answerKey?.accepted,
  };
}

export type AnswerInput = { picked: string[]; text: string };

// Convertit la saisie de l'élève ; renvoie null s'il n'a rien répondu
export function toUserAnswer(q: QuestionData, input: AnswerInput): UserAnswer {
  if (q.kind === 'single' || q.kind === 'true_false' || q.kind === 'multiple') {
    return input.picked.length > 0 ? { type: 'choices', choiceIds: input.picked } : null;
  }
  if (q.kind === 'numeric') {
    const cleaned = input.text.trim().replace(',', '.').replace(/\s/g, '');
    if (cleaned === '') return null;
    const value = Number(cleaned);
    return Number.isFinite(value) ? { type: 'numeric', value } : null;
  }
  if (q.kind === 'short_text') {
    return input.text.trim() === '' ? null : { type: 'text', value: input.text };
  }
  return null;
}
