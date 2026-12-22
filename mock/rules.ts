// Concours blanc : règles d'une épreuve, tirage des questions, correction et résultat global.
// Logique pure (aucun import React / Expo) : tout est piloté par les données d'`exam_papers` et d'`ex_paper_ext`.
import { gradeQuestion, scorePaper, type GradableQuestion, type QuestionResult, type QuestionStatus, type UserAnswer } from '../scoring/grading';

/** Seuil indicatif de réussite sur 20. Convention de l'application, pas une règle officielle. */
export const INDICATIVE_PASS_MARK = 10;

export type PartRule = {
  /** nombre de questions du « premier exercice » (chacune notée sur 1 point) */
  questions: number;
  /** seuil éliminatoire, exprimé sur `scale` */
  threshold: number;
  scale: number;
  /** poids de ce premier exercice dans la note de l'épreuve (0 à 1) */
  weight: number;
};

export type PaperSpec = {
  paperId: string;
  name: string;
  subjectId: string | null;
  format: string;
  durationMin: number;
  coefficient: number;
  maxScore: number;
  negativeMarking: number;
  /** note de l'épreuve en dessous de laquelle le candidat est éliminé (éliminatoire ou filtrante) */
  eliminatoryBelow: number | null;
  /** épreuve filtrante : les autres copies ne sont pas corrigées si la note est insuffisante */
  filter: boolean;
  /** l'épreuve est marquée éliminatoire mais aucun seuil n'est connu : on ne l'invente pas */
  thresholdUnknown: boolean;
  part: PartRule | null;
  /** nombre officiel de questions, s'il est connu */
  questionCount: number | null;
};

export type PaperRow = {
  id: string;
  name: string;
  subject_id: string | null;
  coefficient: number;
  duration_min: number | null;
  format: string;
  max_score: number;
  negative_marking: number;
  eliminatory: number;
  rule_kind: string | null;
  rule_threshold: number | null;
  rule_scale: number | null;
  rule_weight: number | null;
  questions: number | null;
};

export const DEFAULT_DURATION_MIN = 60;

export function specFromRow(row: PaperRow): PaperSpec {
  const kind = row.rule_kind;
  const threshold = row.rule_threshold;
  let eliminatoryBelow: number | null = null;
  let filter = false;
  let part: PartRule | null = null;
  if (kind === 'filter' && threshold !== null) {
    eliminatoryBelow = threshold;
    filter = true;
  } else if (kind === 'eliminatory_part' && threshold !== null) {
    const scale = row.rule_scale && row.rule_scale > 0 ? row.rule_scale : 10;
    part = { questions: Math.max(1, Math.round(scale)), threshold, scale, weight: Math.min(1, Math.max(0, row.rule_weight ?? 0)) };
  }
  return {
    paperId: row.id,
    name: row.name,
    subjectId: row.subject_id,
    format: row.format,
    durationMin: row.duration_min && row.duration_min > 0 ? row.duration_min : DEFAULT_DURATION_MIN,
    coefficient: row.coefficient > 0 ? row.coefficient : 1,
    maxScore: row.max_score > 0 ? row.max_score : 20,
    negativeMarking: Math.max(0, row.negative_marking),
    eliminatoryBelow,
    filter,
    thresholdUnknown: row.eliminatory === 1 && eliminatoryBelow === null && part === null,
    part,
    questionCount: row.questions && row.questions > 0 ? row.questions : null,
  };
}

// ---------- Tirage des questions ----------
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type MockSize = 'full' | 'short';
export const SHORT_RATIO = 1 / 3;
export const DEFAULT_QUESTION_CAP = 20;

export type PlannedPaper = {
  spec: PaperSpec;
  questionIds: string[];
  /** identifiants des questions du premier exercice éliminatoire (sous-ensemble de questionIds) */
  partIds: string[];
  durationSec: number;
  /** vrai si une question déjà tirée pour une autre épreuve a dû être réutilisée */
  reused: boolean;
  /** pas assez de questions dans la banque pour simuler l'épreuve */
  status: 'ready' | 'no_questions';
  availableCount: number;
};

export type MockPlan = { papers: PlannedPaper[]; size: MockSize; seed: number };

/**
 * Tire les questions de chaque épreuve dans la banque (par matière), sans répéter une question entre épreuves
 * tant que la banque le permet. La durée est proportionnelle au nombre de questions en version réduite.
 */
export function buildMockPlan(input: {
  specs: PaperSpec[];
  pools: Record<string, string[]>; // paperId -> questions candidates
  size: MockSize;
  seed: number;
}): MockPlan {
  const rand = mulberry32(input.seed);
  const used = new Set<string>();
  const papers: PlannedPaper[] = input.specs.map((spec) => {
    const pool = seededShuffle(input.pools[spec.paperId] ?? [], rand);
    const base = spec.questionCount ?? DEFAULT_QUESTION_CAP;
    const wanted = Math.max(1, input.size === 'short' ? Math.round(base * SHORT_RATIO) : base);
    const fresh = pool.filter((id) => !used.has(id));
    let chosen = fresh.slice(0, wanted);
    let reused = false;
    if (chosen.length < wanted && pool.length > chosen.length) {
      const extra = pool.filter((id) => !chosen.includes(id)).slice(0, wanted - chosen.length);
      reused = extra.length > 0;
      chosen = [...chosen, ...extra];
    }
    chosen.forEach((id) => used.add(id));
    const partCount = spec.part ? Math.min(spec.part.questions, chosen.length) : 0;
    const ratio = input.size === 'short' ? Math.min(1, chosen.length / Math.max(1, base)) : 1;
    const durationSec = Math.max(60, Math.round(spec.durationMin * 60 * (input.size === 'short' ? ratio : 1)));
    return {
      spec,
      questionIds: chosen,
      partIds: chosen.slice(0, partCount),
      durationSec,
      reused,
      status: chosen.length > 0 ? 'ready' : 'no_questions',
      availableCount: pool.length,
    };
  });
  return { papers, size: input.size, seed: input.seed };
}

// ---------- Réponse brute -> réponse corrigeable ----------
export function rawToUserAnswer(kind: GradableQuestion['kind'], raw: string | null | undefined): UserAnswer {
  if (!raw) return null;
  let v: { choices?: unknown; text?: unknown };
  try {
    v = JSON.parse(raw) as { choices?: unknown; text?: unknown };
  } catch {
    return null;
  }
  if (kind === 'single' || kind === 'multiple' || kind === 'true_false') {
    const ids = Array.isArray(v.choices) ? v.choices.filter((x): x is string => typeof x === 'string') : [];
    return ids.length > 0 ? { type: 'choices', choiceIds: ids } : null;
  }
  const text = typeof v.text === 'string' ? v.text.trim() : '';
  if (text === '') return null;
  if (kind === 'numeric') {
    const n = Number(text.replace(',', '.').replace(/\s/g, ''));
    return Number.isFinite(n) ? { type: 'numeric', value: n } : null;
  }
  if (kind === 'short_text') return { type: 'text', value: text };
  return null;
}

// ---------- Correction d'une épreuve ----------
export type MockQuestion = GradableQuestion & { topicId: string };

export type MockPaperResult = {
  paperId: string;
  coefficient: number;
  grade: number; // sur maxScore
  maxScore: number;
  rawScore: number;
  rawMax: number;
  correct: number;
  partial: number;
  wrong: number;
  blank: number;
  questions: QuestionResult[];
  partGrade: number | null; // sur part.scale
  partEliminated: boolean;
  /** note sous le seuil de l'épreuve (éliminatoire ou filtrante) */
  belowThreshold: boolean;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

export function scoreMockPaper(
  spec: PaperSpec,
  questions: MockQuestion[],
  partIds: string[],
  answers: Record<string, UserAnswer | undefined>,
): MockPaperResult {
  const partSet = new Set(partIds);
  const partQs = spec.part ? questions.filter((q) => partSet.has(q.id)) : [];
  const restQs = spec.part ? questions.filter((q) => !partSet.has(q.id)) : questions;
  const common = { coefficient: spec.coefficient, negativeMarking: spec.negativeMarking, partialCredit: true };

  const rest = restQs.length > 0 ? scorePaper({ paperId: spec.paperId, maxScore: spec.maxScore, ...common }, restQs, answers) : null;
  const part = spec.part && partQs.length > 0
    ? scorePaper({ paperId: spec.paperId, maxScore: spec.part.scale, ...common }, partQs, answers)
    : null;

  let grade = 0;
  if (part && rest && spec.part) {
    grade = (spec.part.weight * part.grade) / spec.part.scale * spec.maxScore + (1 - spec.part.weight) * rest.grade;
  } else if (part && spec.part) {
    grade = (part.grade / spec.part.scale) * spec.maxScore;
  } else if (rest) {
    grade = rest.grade;
  }
  grade = r2(grade);
  const all = [...(part?.questions ?? []), ...(rest?.questions ?? [])];
  const count = (s: QuestionStatus) => all.filter((x) => x.status === s).length;
  const partEliminated = Boolean(spec.part && part && part.grade < spec.part.threshold);
  return {
    paperId: spec.paperId,
    coefficient: spec.coefficient,
    grade,
    maxScore: spec.maxScore,
    rawScore: r2((part?.rawScore ?? 0) + (rest?.rawScore ?? 0)),
    rawMax: (part?.rawMax ?? 0) + (rest?.rawMax ?? 0),
    correct: count('correct'),
    partial: count('partial'),
    wrong: count('wrong'),
    blank: count('blank'),
    questions: all,
    partGrade: part ? part.grade : null,
    partEliminated,
    belowThreshold: spec.eliminatoryBelow !== null && grade < spec.eliminatoryBelow,
  };
}

// ---------- Résultat global ----------
export type EliminationReason = {
  paperId: string;
  kind: 'part' | 'paper' | 'filter';
  value: number;
  threshold: number;
  scale: number;
};

export type MockOutcome = {
  /** moyenne pondérée sur 20, calculée sur les épreuves simulées */
  average: number;
  coefficientCovered: number;
  coefficientTotal: number;
  /** toutes les épreuves du concours ont été simulées */
  complete: boolean;
  missingPaperIds: string[];
  eliminations: EliminationReason[];
  /** épreuves dont la copie ne serait pas corrigée à cause d'une épreuve filtrante */
  notCorrectedPaperIds: string[];
  /** vrai/faux seulement si le concours est complet ; null = on ne peut pas conclure */
  admissible: boolean | null;
  passMark: number;
  unknownThresholdPaperIds: string[];
};

export function scoreMockExam(
  specs: PaperSpec[],
  results: MockPaperResult[],
  passMark: number = INDICATIVE_PASS_MARK,
): MockOutcome {
  const byId = new Map(results.map((r) => [r.paperId, r]));
  let weighted = 0;
  let covered = 0;
  const eliminations: EliminationReason[] = [];
  const missing: string[] = [];
  let filterHit = false;
  for (const spec of specs) {
    const r = byId.get(spec.paperId);
    if (!r) {
      missing.push(spec.paperId);
      continue;
    }
    weighted += (r.grade / r.maxScore) * 20 * r.coefficient;
    covered += r.coefficient;
    if (spec.part && r.partEliminated && r.partGrade !== null) {
      eliminations.push({ paperId: spec.paperId, kind: 'part', value: r.partGrade, threshold: spec.part.threshold, scale: spec.part.scale });
    }
    if (spec.eliminatoryBelow !== null && r.belowThreshold) {
      eliminations.push({ paperId: spec.paperId, kind: spec.filter ? 'filter' : 'paper', value: r.grade, threshold: spec.eliminatoryBelow, scale: spec.maxScore });
      if (spec.filter) filterHit = true;
    }
  }
  const total = specs.reduce((s, p) => s + p.coefficient, 0);
  const average = covered > 0 ? r2(weighted / covered) : 0;
  const complete = missing.length === 0 && specs.length > 0;
  const filterIds = new Set(eliminations.filter((e) => e.kind === 'filter').map((e) => e.paperId));
  const notCorrected = filterHit ? results.map((r) => r.paperId).filter((id) => !filterIds.has(id)) : [];
  return {
    average,
    coefficientCovered: covered,
    coefficientTotal: total,
    complete,
    missingPaperIds: missing,
    eliminations,
    notCorrectedPaperIds: notCorrected,
    admissible: complete ? eliminations.length === 0 && average >= passMark : eliminations.length > 0 ? false : null,
    passMark,
    unknownThresholdPaperIds: specs.filter((s) => s.thresholdUnknown).map((s) => s.paperId),
  };
}

/** Correction d'une seule question avec le barème de l'épreuve (aperçu après coup). */
export function gradeWithSpec(spec: PaperSpec, q: GradableQuestion, raw: string | null | undefined): QuestionResult {
  return gradeQuestion(q, rawToUserAnswer(q.kind, raw), { negativeMarking: spec.negativeMarking, partialCredit: true });
}
