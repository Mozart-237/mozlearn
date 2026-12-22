// Validation des packs (docs/PACK_FORMAT.md) : MÊMES règles que features/study/pack.ts + features/latex/validate.ts
// (scripts/validate-pack.mjs), réécrites en JavaScript pur car le serveur n'importe jamais le code de l'application.
// tests/pack.test.mjs compare les deux verdicts sur le pack de démonstration quand le dépôt de l'application est présent.
const LANGS = ['fr', 'en', 'ar', 'pt'];
const ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const KNOWN = new Set(('section subsection subsubsection textbf textit emph underline texttt begin end item frac dfrac binom sqrt sum prod int iint oint lim max min ' +
  'alpha beta gamma delta epsilon varepsilon zeta eta theta lambda mu nu xi pi rho sigma tau phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega ' +
  'leq geq neq approx in subset infty to Rightarrow Leftrightarrow Rightarrow rightarrow leftarrow mathbb vec overline hat tilde left right text mathrm operatorname ' +
  'includegraphics caption cdot times pm le ge ne cup cap forall exists partial nabla ldots dots cdots quad qquad label sin cos tan ln log exp mathbf mathcal').split(' '));

export function validateLatex(src) {
  const errors = [];
  const unsupported = new Map();
  const s = String(src).replace(/(^|[^\\])%.*$/gm, '$1');
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    if (c === '}') { depth--; if (depth < 0) { errors.push('accolade fermante sans ouvrante'); break; } }
  }
  if (depth > 0) errors.push('accolade ouvrante non fermée');
  const stack = [];
  for (const m of s.matchAll(/\\(begin|end)\{([^}]*)\}/g)) {
    if (m[1] === 'begin') stack.push(m[2]);
    else if (stack.pop() !== m[2]) { errors.push(`\\end{${m[2]}} sans \\begin correspondant`); break; }
  }
  if (stack.length) errors.push(`\\begin{${stack[stack.length - 1]}} non fermé`);
  const noDouble = s.replace(/\\\$/g, '').replace(/\$\$/g, '');
  if ((noDouble.match(/\$/g) ?? []).length % 2) errors.push('$ non apparié');
  if ((s.match(/\\left\b/g) ?? []).length !== (s.match(/\\right\b/g) ?? []).length) errors.push('\\left/\\right non appariés');
  for (const m of s.matchAll(/\\([A-Za-z]+)/g)) if (!KNOWN.has(m[1])) unsupported.set(m[1], (unsupported.get(m[1]) ?? 0) + 1);
  return { errors, unsupported: [...unsupported].map(([name, count]) => ({ name, count })) };
}

const isStr = (v, max = 1e6) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const relPath = (p) => typeof p === 'string' && p.length > 0 && !p.startsWith('/') && !p.includes('..') && !/^[a-z]+:/i.test(p) && !p.includes('\\');
const https = (u) => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u);

export function validateQuestion(q, path, errors) {
  if (!isStr(q.id, 80)) errors.push({ path: `${path}.id`, message: 'identifiant requis' });
  if (!isStr(q.chapter, 80)) errors.push({ path: `${path}.chapter`, message: 'chapter obligatoire' });
  if (!isStr(q.statement, 5000)) errors.push({ path: `${path}.statement`, message: 'énoncé requis' });
  if (!['single', 'multiple', 'true_false', 'numeric'].includes(q.kind)) errors.push({ path: `${path}.kind`, message: 'type inconnu' });
  if (q.difficulty != null && !(Number.isInteger(q.difficulty) && q.difficulty >= 1 && q.difficulty <= 5)) errors.push({ path: `${path}.difficulty`, message: 'difficulté 1 à 5' });
  if (q.kind === 'numeric') {
    if (typeof q.answerKey?.numeric !== 'number' || !Number.isFinite(q.answerKey.numeric)) errors.push({ path: `${path}.answerKey`, message: 'réponse numérique requise' });
    if (q.choices) errors.push({ path: `${path}.choices`, message: 'pas de choix pour une question numérique' });
    return;
  }
  const ch = q.choices;
  if (!Array.isArray(ch) || ch.length < 2 || ch.length > 8) return void errors.push({ path: `${path}.choices`, message: '2 à 8 choix' });
  const labels = new Set(ch.map((c) => c?.label));
  if (labels.size !== ch.length || ch.some((c) => !isStr(c?.label, 500))) errors.push({ path: `${path}.choices`, message: 'libellés uniques et non vides' });
  const good = ch.filter((c) => c?.correct === true).length;
  if (q.kind !== 'multiple' && good !== 1) errors.push({ path: `${path}.choices`, message: 'exactement une bonne réponse' });
  if (q.kind === 'multiple' && good < 1) errors.push({ path: `${path}.choices`, message: 'au moins une bonne réponse' });
}

export function validatePack(pack, { maxUnsupportedPerLesson } = {}) {
  const errors = [];
  const warnings = [];
  const e = (path, message) => errors.push({ path, message });
  if (!pack || typeof pack !== 'object') return { errors: [{ path: '', message: 'pack illisible' }], warnings, counts: {} };
  if (pack.format !== 'mozlearn-pack') e('format', 'doit valoir "mozlearn-pack"');
  if (pack.schema !== 1) e('schema', 'doit valoir 1');
  if (typeof pack.id !== 'string' || !ID.test(pack.id)) e('id', 'identifiant invalide');
  if (!Number.isInteger(pack.version) || pack.version < 1) e('version', 'entier >= 1');
  if (!LANGS.includes(pack.lang)) e('lang', 'fr, en, ar ou pt');
  if (!isStr(pack.title, 200)) e('title', 'titre requis');
  if (!isStr(pack.scope?.subject, 80)) e('scope.subject', 'matière requise');
  if (!['ai', 'human'].includes(pack.generated?.by)) e('generated.by', '"ai" ou "human"');
  else if (pack.generated.by === 'ai' && !isStr(pack.generated.model)) e('generated.model', 'obligatoire si by = "ai"');
  if (pack.generated?.date != null && !/^\d{4}-\d{2}-\d{2}$/.test(pack.generated.date)) e('generated.date', 'AAAA-MM-JJ');
  const reviewed = pack.reviewed ?? 0;
  if (![0, 1].includes(reviewed)) e('reviewed', '0 ou 1');
  if (reviewed === 1 && !isStr(pack.reviewer, 200)) e('reviewer', 'un pack relu exige un relecteur');
  const counts = {};
  const ids = {};
  for (const key of ['topics', 'lessons', 'flashcards', 'questions', 'mindmaps', 'annales']) {
    const list = pack[key] ?? [];
    if (!Array.isArray(list) || list.length > 5000) { e(key, 'tableau de 5000 éléments maximum'); continue; }
    counts[key] = list.length;
    ids[key] = new Set();
    list.forEach((x, i) => {
      if (!x || typeof x !== 'object') return e(`${key}[${i}]`, 'objet attendu');
      if (!isStr(x.id, 80)) e(`${key}[${i}].id`, 'identifiant requis');
      else if (ids[key].has(x.id)) e(`${key}[${i}].id`, 'identifiant en double');
      else ids[key].add(x.id);
    });
  }
  (pack.topics ?? []).forEach((t, i) => {
    if (!isStr(t?.subject, 80)) e(`topics[${i}].subject`, 'matière requise');
    if (!isStr(t?.name, 160)) e(`topics[${i}].name`, 'nom requis');
  });
  const topicRef = (path, topic) => {
    if (topic != null && !ids.topics?.has(topic)) warnings.push({ path, message: `thème « ${topic} » absent du pack (doit exister dans l'application)` });
  };
  (pack.lessons ?? []).forEach((l, i) => {
    const p = `lessons[${i}]`;
    if (!isStr(l?.title, 300)) e(`${p}.title`, 'titre requis');
    if (!['latex', 'richtext'].includes(l?.format ?? 'richtext')) e(`${p}.format`, 'latex ou richtext');
    if (typeof l?.body !== 'string' || l.body.length > 300000 || !l.body.trim()) e(`${p}.body`, 'texte requis (300 000 caractères max)');
    else if (l.format === 'latex') {
      const r = validateLatex(l.body);
      for (const m of r.errors) e(`${p}.body`, `LaTeX : ${m}`);
      const total = r.unsupported.reduce((s, u) => s + u.count, 0);
      if (total) warnings.push({ path: `${p}.body`, message: `${total} commande(s) LaTeX non gérée(s)` });
      if (maxUnsupportedPerLesson != null && total > maxUnsupportedPerLesson) e(`${p}.body`, 'trop de commandes non gérées');
    }
    topicRef(`${p}.topic`, l?.topic);
    (l?.media ?? []).forEach((m, j) => { if (!relPath(m?.file)) e(`${p}.media[${j}].file`, 'chemin relatif sans .. ni URL'); });
  });
  (pack.questions ?? []).forEach((q, i) => { validateQuestion(q ?? {}, `questions[${i}]`, errors); topicRef(`questions[${i}].topic`, q?.topic); });
  (pack.flashcards ?? []).forEach((f, i) => {
    if (!isStr(f?.front, 2000) || !isStr(f?.back, 2000)) e(`flashcards[${i}]`, 'recto et verso requis');
    topicRef(`flashcards[${i}].topic`, f?.topic);
  });
  (pack.mindmaps ?? []).forEach((m, i) => {
    const p = `mindmaps[${i}]`;
    const nodes = Array.isArray(m?.nodes) ? m.nodes : [];
    if (!nodes.length || nodes.length > 80) e(`${p}.nodes`, '1 à 80 nœuds');
    const nid = new Set(nodes.map((n) => n?.id));
    (m?.links ?? []).forEach((l, j) => { if (!nid.has(l?.from) || !nid.has(l?.to)) e(`${p}.links[${j}]`, 'lien vers un nœud inexistant'); });
  });
  (pack.annales ?? []).forEach((a, i) => {
    const p = `annales[${i}]`;
    if (!isStr(a?.exam, 80)) e(`${p}.exam`, 'concours requis');
    if (!Number.isInteger(a?.year) || a.year < 1950 || a.year > 2100) e(`${p}.year`, 'année invalide');
    if (!isStr(a?.title, 300)) e(`${p}.title`, 'titre requis');
    for (const k of ['pdfUrl', 'solutionUrl']) if (a?.[k] != null && !https(a[k])) e(`${p}.${k}`, 'URL https:// uniquement');
    (a?.themes ?? []).forEach((t, j) => { if (!isStr(t?.chapter, 80) || !Number.isInteger(t?.count) || t.count < 0) e(`${p}.themes[${j}]`, 'chapter et count requis'); });
  });
  return { errors, warnings, counts };
}

/** Validation d'un élément du CMS avant relecture (même logique que le pack qui le contiendra). */
export function validateItemBody(kind, body) {
  const errors = [];
  const warnings = [];
  if (!body || typeof body !== 'object') return { errors: [{ path: 'body', message: 'objet attendu' }], warnings };
  if (kind === 'lesson') {
    if (typeof body.body !== 'string' || !body.body.trim()) errors.push({ path: 'body.body', message: 'texte requis' });
    else if ((body.format ?? 'latex') === 'latex') {
      const r = validateLatex(body.body);
      r.errors.forEach((m) => errors.push({ path: 'body.body', message: `LaTeX : ${m}` }));
      if (r.unsupported.length) warnings.push({ path: 'body.body', message: `${r.unsupported.length} commande(s) non gérée(s)` });
    }
    if (!isStr(body.topic, 80)) errors.push({ path: 'body.topic', message: 'thème requis' });
  } else if (kind === 'qcm') {
    validateQuestion({ id: 'x', ...body }, 'body', errors);
    if (!isStr(body.topic, 80)) errors.push({ path: 'body.topic', message: 'thème requis' });
    if (!body.explanation) warnings.push({ path: 'body.explanation', message: 'explication absente' });
  } else if (kind === 'annale') {
    const p = validatePack({ format: 'mozlearn-pack', schema: 1, id: 'x', version: 1, lang: 'fr', title: 'x', scope: { subject: 'x' }, generated: { by: 'human' }, annales: [{ id: 'x', ...body }] });
    errors.push(...p.errors.map((x) => ({ ...x, path: x.path.replace(/^annales\[0\]/, 'body') })));
  } else if (kind === 'programme') {
    if (!Array.isArray(body.topics) || !body.topics.length) errors.push({ path: 'body.topics', message: 'au moins un thème' });
    (body.topics ?? []).forEach((t, i) => { if (!isStr(t?.id, 80) || !isStr(t?.name, 160)) errors.push({ path: `body.topics[${i}]`, message: 'id et name requis' }); });
  } else errors.push({ path: 'kind', message: 'type inconnu' });
  return { errors, warnings };
}
