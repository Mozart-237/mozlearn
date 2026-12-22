// Lot b1 : socles de préparation A à H. L'utilisateur choisit plusieurs concours ; on calcule les socles à travailler
// et leur poids. Poids « coef » = d'après les coefficients publiés des épreuves ; « indicative » = répartition
// indicative quand les coefficients ne sont pas publiés (socle entier = 1, partie d'un concours = 0,5).
export type BaseLinkInput = { base: string; scope: 'full' | 'partial' };
export type PaperInput = { coef: number; base: string | null };
export type SelectedExam = { examId: string; papers: PaperInput[]; links: BaseLinkInput[] };

export type BaseWeight = {
  base: string;
  /** part du travail, 0 à 1 (la somme sur tous les socles vaut 1, ou 0 si rien n'est sélectionné) */
  weight: number;
  /** concours qui réclament ce socle */
  examIds: string[];
  basis: 'coef' | 'indicative' | 'mixed';
};

/** Répartition d'un concours entre socles : somme = 1. */
export function examBaseShares(exam: SelectedExam): { shares: Record<string, number>; basis: 'coef' | 'indicative' } {
  const coefPapers = exam.papers.filter((p) => p.base && p.coef > 0);
  const total = coefPapers.reduce((s, p) => s + p.coef, 0);
  const shares: Record<string, number> = {};
  if (total > 0) {
    for (const p of coefPapers) shares[p.base as string] = (shares[p.base as string] ?? 0) + p.coef / total;
    return { shares, basis: 'coef' };
  }
  const raw: Record<string, number> = {};
  for (const l of exam.links) {
    const w = l.scope === 'full' ? 1 : 0.5;
    raw[l.base] = Math.max(raw[l.base] ?? 0, w);
  }
  const sum = Object.values(raw).reduce((s, v) => s + v, 0);
  if (sum === 0) return { shares: {}, basis: 'indicative' };
  for (const [b, v] of Object.entries(raw)) shares[b] = v / sum;
  return { shares, basis: 'indicative' };
}

export function computeBases(selection: SelectedExam[]): BaseWeight[] {
  const acc = new Map<string, { w: number; exams: string[]; coef: boolean; ind: boolean }>();
  let counted = 0;
  for (const exam of selection) {
    const { shares, basis } = examBaseShares(exam);
    if (Object.keys(shares).length === 0) continue;
    counted += 1;
    for (const [b, v] of Object.entries(shares)) {
      const cur = acc.get(b) ?? { w: 0, exams: [], coef: false, ind: false };
      cur.w += v;
      if (!cur.exams.includes(exam.examId)) cur.exams.push(exam.examId);
      if (basis === 'coef') cur.coef = true;
      else cur.ind = true;
      acc.set(b, cur);
    }
  }
  return [...acc.entries()]
    .map(([base, v]) => ({
      base,
      weight: counted > 0 ? v.w / counted : 0,
      examIds: v.exams,
      basis: (v.coef && v.ind ? 'mixed' : v.coef ? 'coef' : 'indicative') as BaseWeight['basis'],
    }))
    .sort((a, b) => b.weight - a.weight || a.base.localeCompare(b.base));
}

/** Concours de la sélection dont aucun socle n'est connu. */
export function examsWithoutBase(selection: SelectedExam[]): string[] {
  return selection.filter((e) => Object.keys(examBaseShares(e).shares).length === 0).map((e) => e.examId);
}
