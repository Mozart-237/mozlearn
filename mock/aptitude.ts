// Tests d'aptitude chronométrés (QCM) : tirage, durée conseillée, correction. Logique pure.
import { APT_BANK, APT_TYPES, type AptItem, type AptType } from './aptitudeBank';
import { mulberry32 } from './rules';

export { APT_BANK, APT_TYPES };
export type { AptItem, AptType };

/** Secondes conseillées par question, par type : repères de l'application (modifiables par l'élève). */
export const APT_SECONDS: Record<AptType, number> = { sequence: 45, logic: 60, speed: 20, verbal: 30 };

export function aptDurationSec(items: AptItem[], factor: number = 1): number {
  const total = items.reduce((s, i) => s + APT_SECONDS[i.type], 0);
  return Math.max(30, Math.ceil((total * factor) / 10) * 10);
}

export function pickAptitude(types: AptType[], count: number, seed: number, bank: AptItem[] = APT_BANK): AptItem[] {
  const rand = mulberry32(seed);
  const pool = bank.filter((i) => types.includes(i.type));
  const out = pool.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, Math.max(0, count));
}

export type AptResult = {
  total: number;
  correct: number;
  wrong: number;
  blank: number;
  score: number; // points (1 par bonne réponse, moins `negative` par mauvaise)
  max: number;
  percent: number;
  avgTimeMs: number; // moyenne sur les questions répondues
  perMinute: number | null; // bonnes réponses par minute de travail effectif
  byType: Record<AptType, { total: number; correct: number }>;
};

export function gradeAptitude(items: AptItem[], answers: (number | null)[], timesMs: number[], negative: number = 0): AptResult {
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  let answeredTime = 0;
  let answered = 0;
  const byType: AptResult['byType'] = { sequence: { total: 0, correct: 0 }, logic: { total: 0, correct: 0 }, speed: { total: 0, correct: 0 }, verbal: { total: 0, correct: 0 } };
  items.forEach((item, i) => {
    const a = answers[i];
    byType[item.type].total += 1;
    if (a === null || a === undefined) {
      blank += 1;
      return;
    }
    answered += 1;
    answeredTime += timesMs[i] ?? 0;
    if (a === item.correct) {
      correct += 1;
      byType[item.type].correct += 1;
    } else wrong += 1;
  });
  const score = Math.round((correct - wrong * Math.max(0, negative)) * 100) / 100;
  return {
    total: items.length,
    correct,
    wrong,
    blank,
    score: Math.max(0, score),
    max: items.length,
    percent: items.length ? Math.round((Math.max(0, score) / items.length) * 100) : 0,
    avgTimeMs: answered ? Math.round(answeredTime / answered) : 0,
    perMinute: answeredTime > 0 ? Math.round((correct / (answeredTime / 60000)) * 10) / 10 : null,
    byType,
  };
}

export function sequenceText(item: AptItem): string {
  return `${(item.terms ?? []).join(' ; ')} ; ?`;
}
export function relationText(item: AptItem): string[] {
  return (item.relations ?? []).map(([a, b]) => `${a} > ${b}`);
}
