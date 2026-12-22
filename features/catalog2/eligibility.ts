// Lot b1 : simulateur d'éligibilité (âge, diplôme, nationalité/pays, filière) : fonctions pures.
// Seuls les critères réellement publiés sont vérifiés ; tout le reste reste « à vérifier » (jamais présumé).
import { daysBetween } from '../catalog/deadlines';
import { LEVEL_ORDER, type CriterionKind, type LevelCode } from './model';
import { residenceMatch, type ExamRow } from './filters';

export type Profile = {
  /** AAAA-MM-JJ, saisi dans l'écran, non conservé */
  birthDate?: string | null;
  level?: LevelCode | null;
  series?: string | null;
  countryIso?: string | null;
};

export type Criterion = { kind: CriterionKind; value: string };
export type CheckCode =
  | 'age_min' | 'age_max' | 'born_after' | 'series' | 'level' | 'country' | 'attempts' | 'birth_missing' | 'series_missing'
  | 'level_missing' | 'level_unknown' | 'country_missing' | 'country_maybe';
export type Check = { code: CheckCode; status: 'ok' | 'fail' | 'unknown'; detail?: string };
export type Verdict = 'eligible' | 'not_eligible' | 'unknown';
export type EligibilityResult = { verdict: Verdict; checks: Check[] };

export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

export function levelRank(l: LevelCode): number {
  return LEVEL_ORDER.indexOf(l);
}

export function checkEligibility(
  profile: Profile,
  exam: Pick<ExamRow, 'levels' | 'hostIso' | 'eligibleIso' | 'sitIso' | 'scope'> & { criteria: Criterion[] },
  today: string,
): EligibilityResult {
  const checks: Check[] = [];
  const birth = profile.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate) ? profile.birthDate : null;
  for (const c of exam.criteria) {
    if (c.kind === 'born_after') {
      if (!birth) checks.push({ code: 'birth_missing', status: 'unknown', detail: c.value });
      else checks.push({ code: 'born_after', status: birth > c.value ? 'ok' : 'fail', detail: c.value });
    } else if (c.kind === 'age_lt' || c.kind === 'age_le' || c.kind === 'age_ge') {
      if (!birth) {
        checks.push({ code: 'birth_missing', status: 'unknown', detail: c.value });
      } else {
        const age = ageOn(birth, today);
        const n = Number(c.value);
        const ok = c.kind === 'age_lt' ? age < n : c.kind === 'age_le' ? age <= n : age >= n;
        checks.push({ code: c.kind === 'age_ge' ? 'age_min' : 'age_max', status: ok ? 'ok' : 'fail', detail: c.value });
      }
    } else if (c.kind === 'series') {
      const list = c.value.split(',').map((s) => s.trim().toUpperCase());
      const s = (profile.series ?? '').trim().toUpperCase();
      if (!s) checks.push({ code: 'series_missing', status: 'unknown', detail: c.value });
      else checks.push({ code: 'series', status: list.includes(s) ? 'ok' : 'fail', detail: c.value });
    } else if (c.kind === 'attempts_max') {
      checks.push({ code: 'attempts', status: 'unknown', detail: c.value });
    }
  }
  if (exam.levels.length === 0) {
    checks.push({ code: 'level_unknown', status: 'unknown' });
  } else if (!profile.level) {
    checks.push({ code: 'level_missing', status: 'unknown' });
  } else {
    const min = Math.min(...exam.levels.map(levelRank));
    checks.push({ code: 'level', status: levelRank(profile.level) >= min ? 'ok' : 'fail' });
  }
  if (!profile.countryIso) {
    checks.push({ code: 'country_missing', status: 'unknown' });
  } else {
    const r = residenceMatch(exam, profile.countryIso);
    checks.push(r === 'yes' ? { code: 'country', status: 'ok' } : r === 'maybe' ? { code: 'country_maybe', status: 'unknown' } : { code: 'country', status: 'fail' });
  }
  const verdict: Verdict = checks.some((c) => c.status === 'fail') ? 'not_eligible' : checks.every((c) => c.status === 'ok') ? 'eligible' : 'unknown';
  return { verdict, checks };
}

export type Recommendation = { exam: ExamRow; result: EligibilityResult; exactLevel: boolean; score: number };

/** Concours adaptés au profil : éligibles ou « à vérifier » (jamais ceux dont un critère publié échoue),
 * classés par niveau exact, verdict, popularité, fiabilité des dates. */
export function recommend(
  profile: Profile,
  rows: (ExamRow & { criteria: Criterion[] })[],
  today: string,
  limit: number = 10,
): Recommendation[] {
  const out: Recommendation[] = [];
  for (const exam of rows) {
    if (exam.isExample) continue;
    const result = checkEligibility(profile, exam, today);
    if (result.verdict === 'not_eligible') continue;
    const exactLevel = !!profile.level && exam.levels.includes(profile.level);
    const score = (result.verdict === 'eligible' ? 100 : 0) + (exactLevel ? 50 : 0) + exam.pop * 5 + (exam.rel === 'confirmed' ? 3 : exam.rel === 'estimate' ? 1 : 0)
      + (exam.nextDate ? Math.max(0, 2 - daysBetween(today, exam.nextDate) / 365) : 0);
    out.push({ exam, result, exactLevel, score });
  }
  return out.sort((a, b) => b.score - a.score || a.exam.name.localeCompare(b.exam.name)).slice(0, limit);
}
