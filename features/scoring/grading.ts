export type QuestionKind =
  | 'single'
  | 'multiple'
  | 'true_false'
  | 'numeric'
  | 'short_text'
  | 'essay';

export type GradableQuestion = {
  id: string;
  kind: QuestionKind;
  points: number;
  correctChoiceIds?: string[];
  numericAnswer?: number;
  numericTolerance?: number;
  acceptedTexts?: string[];
};

export type UserAnswer =
  | { type: 'choices'; choiceIds: string[] }
  | { type: 'numeric'; value: number | null }
  | { type: 'text'; value: string }
  | null;

export type GradeOptions = {
  negativeMarking: number; // 0.25 = on retire un quart des points d'une mauvaise réponse
  partialCredit: boolean; // points partiels pour les questions à choix multiples
};

export type QuestionStatus = 'correct' | 'partial' | 'wrong' | 'blank' | 'pending';

export type QuestionResult = {
  questionId: string;
  status: QuestionStatus;
  score: number;
  maxScore: number;
};

// ---------- Outils ----------

export function normalizeText(value: string): string {
  let text = value.trim().toLowerCase();
  try {
    text = text.normalize('NFD');
  } catch {
    // normalisation indisponible : on continue sans
  }
  return text
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ');
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function wrongResult(
  question: GradableQuestion,
  options: GradeOptions,
): QuestionResult {
  return {
    questionId: question.id,
    status: 'wrong',
    score: -question.points * Math.max(0, options.negativeMarking),
    maxScore: question.points,
  };
}

function okResult(question: GradableQuestion): QuestionResult {
  return {
    questionId: question.id,
    status: 'correct',
    score: question.points,
    maxScore: question.points,
  };
}

function blankResult(question: GradableQuestion): QuestionResult {
  return {
    questionId: question.id,
    status: 'blank',
    score: 0,
    maxScore: question.points,
  };
}

// ---------- Correction d'une question ----------

export function gradeQuestion(
  question: GradableQuestion,
  answer: UserAnswer,
  options: GradeOptions,
): QuestionResult {
  if (question.kind === 'essay') {
    return {
      questionId: question.id,
      status: 'pending',
      score: 0,
      maxScore: question.points,
    };
  }
  if (answer === null) return blankResult(question);

  switch (question.kind) {
    case 'single':
    case 'true_false': {
      if (answer.type !== 'choices' || answer.choiceIds.length === 0) {
        return blankResult(question);
      }
      const correct = question.correctChoiceIds ?? [];
      const isRight =
        answer.choiceIds.length === 1 &&
        correct.length === 1 &&
        answer.choiceIds[0] === correct[0];
      return isRight ? okResult(question) : wrongResult(question, options);
    }

    case 'multiple': {
      if (answer.type !== 'choices' || answer.choiceIds.length === 0) {
        return blankResult(question);
      }
      const correct = new Set(question.correctChoiceIds ?? []);
      const picked = Array.from(new Set(answer.choiceIds));
      const rightPicked = picked.filter((id) => correct.has(id)).length;
      const wrongPicked = picked.length - rightPicked;

      if (wrongPicked === 0 && correct.size > 0 && rightPicked === correct.size) {
        return okResult(question);
      }
      if (options.partialCredit && wrongPicked === 0 && rightPicked > 0) {
        return {
          questionId: question.id,
          status: 'partial',
          score: (question.points * rightPicked) / correct.size,
          maxScore: question.points,
        };
      }
      return wrongResult(question, options);
    }

    case 'numeric': {
      if (answer.type !== 'numeric' || answer.value === null) {
        return blankResult(question);
      }
      if (question.numericAnswer === undefined) return wrongResult(question, options);
      const tolerance = question.numericTolerance ?? 0;
      const isRight =
        Math.abs(answer.value - question.numericAnswer) <= tolerance + 1e-9;
      return isRight ? okResult(question) : wrongResult(question, options);
    }

    case 'short_text': {
      if (answer.type !== 'text' || answer.value.trim() === '') {
        return blankResult(question);
      }
      const given = normalizeText(answer.value);
      const accepted = (question.acceptedTexts ?? []).map(normalizeText);
      return accepted.includes(given) ? okResult(question) : wrongResult(question, options);
    }

    default:
      return blankResult(question);
  }
}

// ---------- Correction d'une épreuve ----------

export type PaperRules = {
  paperId: string;
  coefficient: number;
  maxScore: number; // note maximale de l'épreuve (souvent 20)
  negativeMarking: number;
  partialCredit?: boolean;
  eliminatoryBelow?: number; // note éliminatoire
  allowNegativeGrade?: boolean;
};

export type PaperResult = {
  paperId: string;
  coefficient: number;
  rawScore: number;
  rawMax: number;
  grade: number;
  maxScore: number;
  correct: number;
  partial: number;
  wrong: number;
  blank: number;
  pending: number;
  eliminated: boolean;
  provisional: boolean; // vrai s'il reste des copies à corriger (rédaction)
  questions: QuestionResult[];
};

export function scorePaper(
  rules: PaperRules,
  questions: GradableQuestion[],
  answers: Record<string, UserAnswer | undefined>,
): PaperResult {
  const options: GradeOptions = {
    negativeMarking: rules.negativeMarking,
    partialCredit: rules.partialCredit ?? true,
  };

  const results = questions.map((q) =>
    gradeQuestion(q, answers[q.id] ?? null, options),
  );

  const rawScore = results.reduce((total, r) => total + r.score, 0);
  const rawMax = results.reduce((total, r) => total + r.maxScore, 0);
  const count = (status: QuestionStatus) =>
    results.filter((r) => r.status === status).length;

  const floored = rules.allowNegativeGrade ? rawScore : Math.max(0, rawScore);
  const grade = rawMax > 0 ? round2((floored / rawMax) * rules.maxScore) : 0;
  const pending = count('pending');
  const provisional = pending > 0;
  const eliminated =
    !provisional &&
    rules.eliminatoryBelow !== undefined &&
    grade < rules.eliminatoryBelow;

  return {
    paperId: rules.paperId,
    coefficient: rules.coefficient,
    rawScore: round2(rawScore),
    rawMax,
    grade,
    maxScore: rules.maxScore,
    correct: count('correct'),
    partial: count('partial'),
    wrong: count('wrong'),
    blank: count('blank'),
    pending,
    eliminated,
    provisional,
    questions: results,
  };
}

// ---------- Résultat global du concours ----------

export type ExamOutcome = {
  average: number; // moyenne pondérée sur 20
  admissible: boolean;
  eliminatedPaperIds: string[];
  provisional: boolean;
};

export function scoreExam(results: PaperResult[], passMark: number = 10): ExamOutcome {
  let weighted = 0;
  let totalCoefficient = 0;
  for (const r of results) {
    const normalized = r.maxScore > 0 ? (r.grade / r.maxScore) * 20 : 0;
    weighted += normalized * r.coefficient;
    totalCoefficient += r.coefficient;
  }
  const average = totalCoefficient > 0 ? round2(weighted / totalCoefficient) : 0;
  const eliminatedPaperIds = results.filter((r) => r.eliminated).map((r) => r.paperId);
  return {
    average,
    admissible: eliminatedPaperIds.length === 0 && average >= passMark,
    eliminatedPaperIds,
    provisional: results.some((r) => r.provisional),
  };
}

// ---------- Classement et chronomètre ----------

export function percentile(score: number, cohort: number[]): number {
  if (cohort.length === 0) return 0;
  const below = cohort.filter((v) => v < score).length;
  const equal = cohort.filter((v) => v === score).length;
  return Math.round(((below + 0.5 * equal) / cohort.length) * 100);
}

// Le temps se calcule à partir de l'heure de début : il continue même si
// l'application est fermée ou si le téléphone s'éteint.
export function remainingSeconds(
  startedAtMs: number,
  durationMin: number,
  nowMs: number,
): number {
  const endMs = startedAtMs + durationMin * 60000;
  return Math.max(0, Math.ceil((endMs - nowMs) / 1000));
}

export function isExpired(
  startedAtMs: number,
  durationMin: number,
  nowMs: number,
): boolean {
  return remainingSeconds(startedAtMs, durationMin, nowMs) === 0;
                              }
