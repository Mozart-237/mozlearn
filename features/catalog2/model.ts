// Lot b1 : types et constantes partagés par les données de départ, la logique pure et les écrans.
// Aucun import React / Expo : testable avec Node.
import type { I18n } from '../../data/types';
import type { ExamCategory } from '../../data/types';

export type Reliability = 'confirmed' | 'estimate' | 'unknown';
export type ExamKind = 'national' | 'regional' | 'international';
/** section du recensement d'où vient la fiche : concours externes (ext) ou nationaux (nat) */
export type ExamSection = 'ext' | 'nat';
export type LevelCode = 'cm2' | 'bepc' | 'bac' | 'bac2' | 'licence' | 'master' | 'pro';
export const LEVEL_ORDER: LevelCode[] = ['cm2', 'bepc', 'bac', 'bac2', 'licence', 'master', 'pro'];

/** Comment sait-on où l'on peut composer / qui est éligible */
export type EligibilityScope =
  | 'listed' // liste de pays explicite (lignes ex_exam_countries)
  | 'host_only' // seulement le pays organisateur
  | 'open_foreign' // concours d'un pays ouvert aux candidats étrangers
  | 'sub_saharan' // centres dans la plupart des pays d'Afrique subsaharienne
  | 'members' // États membres d'une organisation (liste non détaillée)
  | 'annual_list'; // liste annuelle de pays (ONU, FAO)

export type SitMode = 'residence_country' | 'host_country' | 'centres' | 'online' | 'capitals' | 'unknown';

export type EventKind = 'reg_open' | 'reg_close' | 'exam' | 'oral' | 'results' | 'other';
export type EventPrecision = 'day' | 'month';

export type CountryRole = 'sit' | 'eligible' | 'host';
export type CountryBasis = 'listed' | 'zone';

export type CriterionKind = 'born_after' | 'age_lt' | 'age_le' | 'age_ge' | 'series' | 'attempts_max';

export type SeedEvent = {
  k: EventKind;
  /** AAAA-MM-JJ (precision day) ou AAAA-MM (precision month) */
  a: string;
  /** fin de période, même format que `a` */
  b?: string;
  /** libellé précis (ex. « Cameroun », « ENSTP ») */
  l?: string;
  /** « ~ » devant la date dans le recensement */
  approx?: boolean;
};

export type SeedStat = {
  metric: 'places' | 'candidates' | 'admitted' | 'competitions';
  value: number;
  /** borne haute pour une fourchette (ex. 200-300 places) */
  max?: number;
  approx?: boolean;
  year?: number;
  note?: string;
};

export type SeedCriterion = { kind: CriterionKind; value: string };

export type ExamSeed = {
  /** code stable dans le pays (id = e_<iso>_<code>) */
  code: string;
  /** pays d'ancrage : iso2 ou « INT » (régional / international) */
  iso: string;
  section: ExamSection;
  kind: ExamKind;
  category: ExamCategory;
  name: I18n;
  org: string;
  families: string[];
  levels: LevelCode[];
  /** niveau tel qu'écrit dans le recensement */
  levelTxt: string;
  /** 1 à 5 étoiles */
  pop: 1 | 2 | 3 | 4 | 5;
  rel: Reliability;
  /** épreuves telles qu'écrites dans le recensement */
  papersTxt: string;
  cal26: string;
  est27: string;
  zone: string;
  scope: EligibilityScope;
  sit: SitMode;
  /** pays éligibles (iso2) */
  eligible?: string[];
  eligibleBasis?: CountryBasis;
  /** pays où l'on compose (iso2) */
  sitIso?: string[];
  events: SeedEvent[];
  /** estimations 2027 (précision mois) */
  est: SeedEvent[];
  /** domaines officiels propres à ce concours */
  sources?: string[];
  /** frais publiés (jamais inventés) */
  fee?: { amount: number; currency: string; note?: string };
  stats?: SeedStat[];
  criteria?: SeedCriterion[];
  /** fiche regroupant ce concours (code de la fiche cible, même pays d'ancrage ou non) */
  seeAlso?: string;
  /** remarque de transcription visible sur la fiche */
  note?: string;
};

export const RELIABILITY_CODE: Record<string, Reliability> = { C: 'confirmed', E: 'estimate', '?': 'unknown' };

export function examIdOf(iso: string, code: string): string {
  return `e_${iso}_${code}`;
}
export function countryIdOf(iso: string): string {
  return `c_${iso}`;
}
