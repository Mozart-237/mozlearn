// Lot b1 : comparateur de concours (fonctions pures). Aucune donnée n'est déduite : une valeur inconnue reste null.
import type { LevelCode, Reliability } from './model';

export type CompareInput = {
  examId: string;
  name: string;
  levels: LevelCode[];
  levelText: string;
  pop: number;
  rel: Reliability;
  families: string[];
  bases: string[];
  papers: { coef: number; durationMin: number | null; eliminatory: boolean }[];
  feeAmount: number | null;
  feeCurrency: string | null;
  places: { value: number; max: number | null }[];
  candidates: number | null;
  nextDate: string | null;
  verified: boolean;
};

export type CompareColumn = {
  examId: string;
  name: string;
  levelText: string;
  pop: number;
  rel: Reliability;
  families: string[];
  bases: string[];
  paperCount: number | null;
  totalCoef: number | null;
  totalMinutes: number | null;
  eliminatoryCount: number | null;
  fee: { amount: number; currency: string } | null;
  /** places publiées (premier chiffre) */
  places: { value: number; max: number | null } | null;
  candidates: number | null;
  /** candidats par place : seulement si les deux chiffres sont publiés (indicatif) */
  candidatesPerPlace: number | null;
  nextDate: string | null;
  verified: boolean;
};

export function compareExams(inputs: CompareInput[]): CompareColumn[] {
  return inputs.map((i) => {
    const hasPapers = i.papers.length > 0;
    const durations = i.papers.map((p) => p.durationMin);
    const totalMinutes = hasPapers && durations.every((d) => d !== null) ? (durations as number[]).reduce((s, d) => s + d, 0) : null;
    const place = i.places[0] ?? null;
    const cpp = i.candidates && place && place.value > 0 ? Math.round((i.candidates / (place.max ? (place.value + place.max) / 2 : place.value)) * 10) / 10 : null;
    return {
      examId: i.examId,
      name: i.name,
      levelText: i.levelText,
      pop: i.pop,
      rel: i.rel,
      families: i.families,
      bases: i.bases,
      paperCount: hasPapers ? i.papers.length : null,
      totalCoef: hasPapers ? i.papers.reduce((s, p) => s + p.coef, 0) : null,
      totalMinutes,
      eliminatoryCount: hasPapers ? i.papers.filter((p) => p.eliminatory).length : null,
      fee: i.feeAmount !== null && i.feeCurrency ? { amount: i.feeAmount, currency: i.feeCurrency } : null,
      places: place,
      candidates: i.candidates,
      candidatesPerPlace: cpp,
      nextDate: i.nextDate,
      verified: i.verified,
    };
  });
}

export type CompareRowKey =
  | 'levelText' | 'pop' | 'rel' | 'families' | 'bases' | 'paperCount' | 'totalCoef' | 'totalMinutes'
  | 'eliminatoryCount' | 'fee' | 'places' | 'candidates' | 'candidatesPerPlace' | 'nextDate';

export const COMPARE_ROWS: CompareRowKey[] = [
  'levelText', 'pop', 'rel', 'families', 'bases', 'paperCount', 'totalCoef', 'totalMinutes', 'eliminatoryCount',
  'fee', 'places', 'candidates', 'candidatesPerPlace', 'nextDate',
];

/** Texte neutre d'une cellule ; null = non communiqué. */
export function cellText(col: CompareColumn, row: CompareRowKey): string | null {
  switch (row) {
    case 'levelText': return col.levelText || null;
    case 'pop': return String(col.pop);
    case 'rel': return col.rel;
    case 'families': return col.families.length ? col.families.join(', ') : null;
    case 'bases': return col.bases.length ? col.bases.join(', ') : null;
    case 'fee': return col.fee ? `${col.fee.amount} ${col.fee.currency}` : null;
    case 'places': return col.places ? (col.places.max ? `${col.places.value}–${col.places.max}` : String(col.places.value)) : null;
    case 'nextDate': return col.nextDate;
    default: {
      const v = col[row];
      return v === null || v === undefined ? null : String(v);
    }
  }
}

/** Une ligne « diffère » si au moins deux concours ont des valeurs différentes. */
export function rowDiffers(cols: CompareColumn[], row: CompareRowKey): boolean {
  return new Set(cols.map((c) => cellText(c, row) ?? '∅')).size > 1;
}
export const MAX_COMPARE = 4;
