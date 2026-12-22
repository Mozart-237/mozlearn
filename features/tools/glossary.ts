// Lot c3 : glossaire hors-ligne. Les termes sont des définitions générales rédigées par l'équipe, NON relues (reviewed = 0).
export const GLOSSARY_IDS = ['function', 'derivative', 'probability', 'mean', 'prime', 'force', 'energy', 'speed', 'atom', 'molecule', 'acid', 'hypothesis', 'argument', 'synthesis'] as const;
export type GlossaryId = (typeof GLOSSARY_IDS)[number];
export const GLOSSARY_CATEGORY: Record<GlossaryId, 'math' | 'science' | 'letters'> = {
  function: 'math', derivative: 'math', probability: 'math', mean: 'math', prime: 'math',
  force: 'science', energy: 'science', speed: 'science', atom: 'science', molecule: 'science', acid: 'science',
  hypothesis: 'letters', argument: 'letters', synthesis: 'letters',
};
export const GLOSSARY_SEED_VERSION = 1;

export type GlossaryEntry = { id: string; category: string; term: Record<string, string>; definition: Record<string, string>; reviewed: number };

const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function filterGlossary(list: GlossaryEntry[], lang: string, q: string, category: string | null): GlossaryEntry[] {
  const n = norm(q.trim());
  return list
    .filter((e) => (!category || e.category === category) && (!n || norm(e.term[lang] ?? '').includes(n) || norm(e.definition[lang] ?? '').includes(n)))
    .sort((a, b) => (a.term[lang] ?? '').localeCompare(b.term[lang] ?? '', lang));
}
