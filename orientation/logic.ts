// Lot b2 : logique pure de l'orientation (auto-évaluation, plan B). Sans React ni Expo.
export const RIASEC = ['R', 'I', 'A', 'S', 'E', 'C'] as const;
export type RiasecType = (typeof RIASEC)[number];
/** 2 items par type (textes dans i18n : t.wp_b2.items[id]). */
export const INTEREST_ITEMS: { id: string; type: RiasecType }[] = RIASEC.flatMap((type) => [1, 2].map((n) => ({ id: `int_${type}${n}`, type })));
export const APTITUDE_ITEMS = ['apt_numeric', 'apt_verbal', 'apt_logic', 'apt_memory', 'apt_practical', 'apt_people'] as const;
/** Types d'intérêt -> catégories d'épreuves du catalogue (exams.category). Piste d'exploration, pas un verdict. */
export const TYPE_CATEGORIES: Record<RiasecType, string[]> = {
  R: ['ingenieur', 'securite_defense'], I: ['sante', 'ingenieur'], A: ['enseignement', 'autre'],
  S: ['enseignement', 'sante'], E: ['justice', 'finance'], C: ['fonction_publique', 'finance'],
};

export type TypeScore = { type: RiasecType; pct: number; answered: number };

export function scoreInterests(answers: Record<string, number>): TypeScore[] {
  return RIASEC.map((type) => {
    const vals = INTEREST_ITEMS.filter((i) => i.type === type && answers[i.id] >= 1 && answers[i.id] <= 5).map((i) => answers[i.id]);
    const pct = vals.length ? Math.round(((vals.reduce((a, b) => a + b, 0) - vals.length) / (4 * vals.length)) * 100) : 0;
    return { type, pct, answered: vals.length };
  }).sort((a, b) => b.pct - a.pct || RIASEC.indexOf(a.type) - RIASEC.indexOf(b.type));
}

export function isComplete(answers: Record<string, number>): boolean {
  return INTEREST_ITEMS.every((i) => answers[i.id] >= 1) && APTITUDE_ITEMS.every((i) => answers[i] >= 1);
}

/** Code à trois lettres (ex. « ISA ») ; null tant que le test n'est pas terminé. */
export function hollandCode(answers: Record<string, number>): string | null {
  if (!INTEREST_ITEMS.every((i) => answers[i.id] >= 1)) return null;
  return scoreInterests(answers).slice(0, 3).map((s) => s.type).join('');
}

export function aptitudeProfile(answers: Record<string, number>): { strong: string[]; work: string[] } {
  const rated = APTITUDE_ITEMS.filter((a) => answers[a] >= 1);
  return { strong: rated.filter((a) => answers[a] >= 4), work: rated.filter((a) => answers[a] <= 2) };
}

export function suggestedCategories(code: string | null): string[] {
  if (!code) return [];
  const out: string[] = [];
  for (const ch of code.split('')) for (const c of TYPE_CATEGORIES[ch as RiasecType] ?? []) if (!out.includes(c)) out.push(c);
  return out;
}

export type ExamLite = { id: string; name: string; category: string };
/** Plan B : concours du catalogue de la même famille de domaines, déjà non choisis ni suivis. */
export function suggestAlternatives(exams: ExamLite[], categories: string[], excludeIds: Iterable<string>, limit = 8): ExamLite[] {
  const ex = new Set(excludeIds);
  return exams.filter((e) => categories.includes(e.category) && !ex.has(e.id)).slice(0, limit);
}

export const PLANB_STATUSES = ['idea', 'preparing', 'applied', 'dropped'] as const;

export type CareerLite = { title: string; field?: string | null; country?: string | null; description?: string | null };
export function filterCareers<T extends CareerLite>(list: T[], q: string, country: string): T[] {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const nq = n(q.trim()), nc = n(country.trim());
  return list.filter((c) =>
    (!nq || n(`${c.title} ${c.field ?? ''} ${c.description ?? ''}`).includes(nq)) && (!nc || n(c.country ?? '').includes(nc)));
}
