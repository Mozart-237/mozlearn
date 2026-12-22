// Lot b1 : recherche, filtres et tri du catalogue (fonctions pures).
import type { ExamCategory } from '../../data/types';
import type { EligibilityScope, LevelCode, Reliability, ExamKind, ExamSection } from './model';

export type ExamRow = {
  id: string;
  code: string;
  name: string;
  org: string;
  category: ExamCategory;
  section: ExamSection;
  kind: ExamKind;
  /** pays d'ancrage (iso2) ou null pour les concours régionaux / internationaux */
  hostIso: string | null;
  families: string[];
  levels: LevelCode[];
  levelText: string;
  pop: number;
  rel: Reliability;
  zone: string;
  scope: EligibilityScope;
  eligibleIso: string[];
  sitIso: string[];
  verified: boolean;
  isExample: boolean;
  /** prochaine date au jour connue (AAAA-MM-JJ) */
  nextDate: string | null;
  /** prochain mois estimé (AAAA-MM) */
  estMonth: string | null;
  subscribed: boolean;
  chosen: boolean;
};

export function normalize(value: string): string {
  let t = value.trim().toLowerCase();
  try {
    t = t.normalize('NFD');
  } catch {
    // normalisation indisponible
  }
  return t.replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ');
}

export type Residence = 'yes' | 'maybe' | 'no';

/** Peut-on composer / se présenter depuis ce pays de résidence ? « maybe » = liste de pays non détaillée. */
export function residenceMatch(e: Pick<ExamRow, 'hostIso' | 'eligibleIso' | 'sitIso' | 'scope'>, iso: string): Residence {
  if (e.hostIso === iso) return 'yes';
  if (e.sitIso.includes(iso) || e.eligibleIso.includes(iso)) return 'yes';
  if (e.scope === 'host_only') return 'no';
  if (e.scope === 'listed') return 'no';
  // sub_saharan / members / annual_list / open_foreign sans liste explicite pour ce pays
  return 'maybe';
}

export type Filters = {
  query?: string;
  /** pays de résidence (iso2) */
  residence?: string | null;
  /** inclure les concours « peut-être » (liste de pays non détaillée) */
  includeMaybe?: boolean;
  family?: string | null;
  level?: LevelCode | null;
  minPop?: number;
  category?: ExamCategory | null;
  reliability?: Reliability | null;
  section?: ExamSection | null;
  /** concours ayant une date (jour ou mois estimé) dans [from, to] (AAAA-MM-JJ) */
  dateFrom?: string | null;
  dateTo?: string | null;
};

function dateInRange(e: ExamRow, from?: string | null, to?: string | null): boolean {
  if (!from && !to) return true;
  const d = e.nextDate ?? (e.estMonth ? `${e.estMonth}-15` : null);
  if (!d) return false;
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export function filterExams(rows: ExamRow[], f: Filters): ExamRow[] {
  const needle = f.query ? normalize(f.query) : '';
  return rows.filter((e) => {
    if (needle && !normalize(`${e.name} ${e.org} ${e.code} ${e.zone}`).includes(needle)) return false;
    if (f.family && !e.families.includes(f.family)) return false;
    if (f.level && !e.levels.includes(f.level)) return false;
    if (f.minPop && e.pop < f.minPop) return false;
    if (f.category && e.category !== f.category) return false;
    if (f.reliability && e.rel !== f.reliability) return false;
    if (f.section && e.section !== f.section) return false;
    if (f.residence) {
      const r = residenceMatch(e, f.residence);
      if (r === 'no' || (r === 'maybe' && !f.includeMaybe)) return false;
    }
    return dateInRange(e, f.dateFrom, f.dateTo);
  });
}

export type SortKey = 'popularity' | 'date' | 'name';

export function sortExams(rows: ExamRow[], key: SortKey, locale: string = 'fr'): ExamRow[] {
  const copy = [...rows];
  const byName = (a: ExamRow, b: ExamRow) => a.name.localeCompare(b.name, locale);
  if (key === 'name') return copy.sort(byName);
  if (key === 'popularity') return copy.sort((a, b) => b.pop - a.pop || byName(a, b));
  const when = (e: ExamRow) => e.nextDate ?? (e.estMonth ? `${e.estMonth}-31` : '9999');
  return copy.sort((a, b) => (when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : byName(a, b)));
}

export function stars(pop: number): string {
  const n = Math.max(0, Math.min(5, Math.round(pop)));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}
