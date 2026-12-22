// Modèles de prompts de génération, VERSIONNÉS, exportés pour le serveur (docs/api/e.md : GET /v1/ai/templates).
// Règle : toute sortie est du JSON strict validé par features/ai/validate.ts AVANT import, puis relue par une personne.
export type PromptTemplate = {
  id: 'qcm' | 'flashcards' | 'lesson' | 'plan';
  version: number;
  vars: string[];
  system: string;
  user: string;
  /** nom du schéma de sortie (validate.ts) */
  schema: 'qcm' | 'flashcards' | 'lesson' | 'plan';
};

const COMMON = [
  'You generate study material for an exam-preparation app used in Africa.',
  'Answer with ONE JSON object only: no prose, no markdown fence.',
  'Cite every fact with "sources": ids or titles of the supplied reference passages; never cite anything not supplied.',
  'NEVER invent official exam figures (seats, cut-off scores, fees, dates, coefficients): if needed, omit them.',
  'The audience may include minors: age-appropriate, neutral, no personal data.',
  'Write in the language given by {{lang}}.',
].join('\n');

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'qcm', version: 1, schema: 'qcm', vars: ['lang', 'topic', 'level', 'count', 'passages'],
    system: `${COMMON}\nProduce multiple-choice questions with exactly one correct choice and a worked explanation.`,
    user: 'Topic: {{topic}}\nDifficulty (1-5): {{level}}\nNumber of questions: {{count}}\nReference passages:\n{{passages}}\n\nJSON shape: {"questions":[{"statement":"...","choices":[{"text":"...","correct":true|false}],"explanation":"...","difficulty":1-5,"sources":["..."]}]}',
  },
  {
    id: 'flashcards', version: 1, schema: 'flashcards', vars: ['lang', 'topic', 'count', 'passages'],
    system: `${COMMON}\nProduce short flashcards: one idea per card.`,
    user: 'Topic: {{topic}}\nNumber of cards: {{count}}\nReference passages:\n{{passages}}\n\nJSON shape: {"cards":[{"front":"...","back":"...","difficulty":1-5,"sources":["..."]}]}',
  },
  {
    id: 'lesson', version: 1, schema: 'lesson', vars: ['lang', 'topic', 'level', 'passages'],
    system: `${COMMON}\nThe lesson body is LaTeX limited to the MozLearn subset: \\section, \\subsection, \\textbf, \\emph, itemize/enumerate, $...$ and \\[...\\] maths. No packages, no \\input, no macros definitions.`,
    user: 'Topic: {{topic}}\nLevel: {{level}}\nReference passages:\n{{passages}}\n\nJSON shape: {"title":"...","latex":"...","sources":["..."]}',
  },
  {
    id: 'plan', version: 1, schema: 'plan', vars: ['lang', 'days', 'minutesPerDay', 'weakTopics', 'availableItems'],
    system: `${COMMON}\nProduce a revision plan in RELATIVE days (day 1, 2, ...): never calendar dates. Only reference item ids that are supplied.`,
    user: 'Number of days: {{days}}\nMinutes per day: {{minutesPerDay}}\nWeak topics: {{weakTopics}}\nAvailable items:\n{{availableItems}}\n\nJSON shape: {"days":[{"day":1,"items":[{"kind":"lesson|quiz|flashcards|mock|review|rest","ref":"id or null","minutes":5-480}]}],"notes":"..."}',
  },
];

export function getTemplate(id: string): PromptTemplate | undefined { return PROMPT_TEMPLATES.find((t) => t.id === id); }

/** Remplace {{var}} ; lève une erreur si une variable manque ; neutralise les accolades dans les valeurs. */
export function renderTemplate(tpl: PromptTemplate, vars: Record<string, string | number>): { system: string; user: string } {
  const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    if (!tpl.vars.includes(k)) throw new Error(`unknown_var:${k}`);
    const v = vars[k];
    if (v === undefined || String(v).trim() === '') throw new Error(`missing_var:${k}`);
    return String(v).replace(/\{\{/g, '{ {').slice(0, 6000);
  });
  return { system: fill(tpl.system), user: fill(tpl.user) };
}

export function exportTemplates(): { templates: PromptTemplate[]; schemaVersion: number } {
  return { templates: PROMPT_TEMPLATES, schemaVersion: 1 };
}
