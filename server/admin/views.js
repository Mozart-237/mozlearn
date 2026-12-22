// Écrans du back-office. Chaque vue renvoie des nœuds DOM ; toutes les données viennent de l'API (états vides honnêtes).
import { h, api, toast, explain, can, fmtDate, pct, me } from './app.js';

export const NAV = [
  { id: 'tableau', label: 'Tableau de bord', group: 'Pilotage', perm: 'kpi.read' },
  { id: 'experiences', label: 'Flags et A/B', group: 'Pilotage', perm: 'flags.manage' },
  { id: 'abus', label: 'Détection d\'abus', group: 'Pilotage', perm: 'abuse.read' },
  { id: 'contenus', label: 'Contenus (CMS)', group: 'Contenus', perm: 'cms.read' },
  { id: 'licences', label: 'Licences', group: 'Contenus', perm: 'cms.read' },
  { id: 'import', label: 'Import en masse', group: 'Contenus', perm: 'cms.write' },
  { id: 'packs', label: 'Packs', group: 'Contenus', perm: 'cms.read' },
  { id: 'catalogue', label: 'Catalogue concours', group: 'Contenus', perm: 'cms.read' },
  { id: 'moderation', label: 'Modération', group: 'Communauté', perm: 'moderation' },
  { id: 'tuteurs', label: 'Tuteurs', group: 'Communauté', perm: 'tutors.verify' },
  { id: 'tickets', label: 'Tickets', group: 'Support', perm: 'support' },
  { id: 'kb', label: 'Base de connaissances', group: 'Support', perm: 'support' },
  { id: 'paiements', label: 'Paiements', group: 'Finances', perm: 'payments.read' },
  { id: 'utilisateurs', label: 'Utilisateurs et rôles', group: 'Administration', perm: 'users.read' },
  { id: 'audit', label: 'Journal d\'audit', group: 'Administration', perm: 'audit.read' },
];
const ROLES = ['learner', 'author', 'reviewer', 'publisher', 'moderator', 'support', 'admin'];
const ROLE_FR = { learner: 'Apprenant', author: 'Auteur', reviewer: 'Relecteur', publisher: 'Éditeur', moderator: 'Modérateur', support: 'Support', admin: 'Administrateur' };
const STATUS_FR = { draft: 'Rédaction', in_review: 'Relecture', validated: 'Validé', published: 'Publié', archived: 'Archivé' };
const KIND_FR = { lesson: 'Leçon (LaTeX)', qcm: 'QCM', annale: 'Annale', programme: 'Programme' };

// ---- Briques
function bar(score) {
  const i = h('i');
  i.style.setProperty('--w', `${score}%`); // la CSP interdit l'attribut style : on passe par le CSSOM
  return h('div', { class: 'bar', role: 'img', 'aria-label': `Fiabilité ${score} sur 100` }, i);
}
const Empty = (text) => h('p', { class: 'empty' }, text);
const pill = (text, kind = '') => h('span', { class: `pill ${kind}` }, text);
function table(cols, rows, empty = 'Aucune donnée pour le moment.') {
  if (!rows?.length) return Empty(empty);
  return h('div', { class: 'tablewrap' }, h('table', {},
    h('thead', {}, h('tr', {}, cols.map((c) => h('th', { scope: 'col', class: c.num ? 'num' : '' }, c.h)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, cols.map((c) => h('td', { class: c.num ? 'num' : '' }, c.f(r))))))));
}
let seq = 0;
function form(fields, submit, onSubmit, { reset = false } = {}) {
  const els = {};
  const f = h('form', { class: 'form' });
  for (const d of fields) {
    const id = `f${++seq}`;
    let input;
    if (d.type === 'textarea') input = h('textarea', { id, name: d.name, class: d.mono ? 'mono' : '', required: d.required, placeholder: d.placeholder });
    else if (d.type === 'select') input = h('select', { id, name: d.name }, d.options.map((o) => h('option', { value: o.value ?? o }, o.label ?? o)));
    else if (d.type === 'checkbox') input = h('input', { id, name: d.name, type: 'checkbox' });
    else input = h('input', { id, name: d.name, type: d.type ?? 'text', required: d.required, min: d.min, max: d.max, step: d.step, placeholder: d.placeholder, maxlength: d.maxlength });
    if (d.type === 'checkbox') input.checked = !!d.value;
    else if (d.value != null) input.value = d.value;
    els[d.name] = input;
    f.append(h('div', { class: 'field' }, h('label', { for: id }, d.label), input, d.help && h('span', { class: 'help' }, d.help)));
  }
  const btn = h('button', { class: 'btn', type: 'submit' }, submit);
  f.append(h('div', { class: 'row' }, btn));
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = {};
    for (const d of fields) v[d.name] = d.type === 'checkbox' ? els[d.name].checked : els[d.name].value;
    btn.disabled = true;
    try { await onSubmit(v); if (reset) f.reset(); } catch (e) { toast(explain(e), true); } finally { btn.disabled = false; }
  });
  return f;
}
const run = async (fn, ok) => { try { const r = await fn(); if (ok) toast(ok); return r; } catch (e) { toast(explain(e), true); return null; } };
const lines = (s) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
const reload = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
const page = (title, ...kids) => [h('h1', {}, title), ...kids];

// ---- Tableau de bord
async function tableau() {
  const k = await api('GET', '/v1/admin/kpi');
  const card = (l, v, n) => h('div', { class: 'card kpi' }, h('div', { class: 'v' }, v ?? '—'), h('div', { class: 'l' }, l), n && h('div', { class: 'n' }, n));
  const none = 'Pas encore de données';
  return page('Tableau de bord',
    h('p', { class: 'muted' }, `Indicateurs calculés depuis la base du serveur — ${fmtDate(k.generatedAt)}. « — » signifie qu'il n'y a pas encore assez de données, jamais une valeur par défaut.`),
    h('div', { class: 'grid' },
      card('Comptes', k.users.total, `${k.users.minors} mineur(s), dont ${k.users.minorsWithConsent} avec accord parental`),
      card('Actifs aujourd\'hui (DAU)', k.activity.dau), card('Actifs 7 jours (WAU)', k.activity.wau), card('Actifs 30 jours (MAU)', k.activity.mau),
      card('Conversion', pct(k.conversion.rate), `${k.conversion.payers} payeur(s) sur ${k.conversion.registered} compte(s)`),
      card('NPS (90 j)', k.nps.score ?? '—', k.nps.responses ? `${k.nps.responses} réponse(s) : ${k.nps.promoters} promoteur(s), ${k.nps.detractors} détracteur(s)` : none),
      card('Tickets ouverts', k.support.openTickets), card('Modération en attente', k.moderation.pending, `${k.moderation.openReports} signalement(s) ouvert(s)`)),
    h('h2', {}, 'Rétention par cohorte d\'inscription'),
    table([{ h: 'Horizon' }, { h: 'Comptes éligibles', num: true }, { h: 'Comptes actifs', num: true }, { h: 'Taux', num: true }].map((c, i) => ({ ...c, f: (r) => r[i] })),
      Object.entries(k.retention).map(([d, v]) => [`J+${d.slice(1)}`, v.eligible, v.retained, pct(v.rate)]), none),
    h('h2', {}, 'Revenus (paiements confirmés, moins remboursés)'),
    table([{ h: 'Devise', f: (r) => r.currency }, { h: 'Net', num: true, f: (r) => r.net }, { h: 'Confirmés', num: true, f: (r) => r.confirmed }, { h: 'Remboursés', num: true, f: (r) => r.refunded }], k.revenue, 'Aucun paiement confirmé.'),
    h('h2', {}, 'Contenus par statut'),
    Object.keys(k.content).length ? h('div', { class: 'row' }, Object.entries(k.content).map(([s, n]) => pill(`${STATUS_FR[s] ?? s} : ${n}`))) : Empty('Aucun contenu.'),
    h('h2', {}, 'IA aujourd\'hui'),
    h('p', {}, `${k.ai.callsToday} appel(s) fournisseur · ${k.ai.cacheHitsToday} réponse(s) du cache · ${k.ai.unavailableToday} refus (fournisseur absent ou en panne)`));
}

// ---- CMS
function bodyFields(kind, b = {}) {
  const common = [];
  if (kind === 'lesson') return [
    { name: 'topic', label: 'Thème (identifiant)', required: true, value: b.topic }, { name: 'durationMin', label: 'Durée (minutes)', type: 'number', min: 1, value: b.durationMin },
    { name: 'text', label: 'Corps de la leçon (LaTeX)', type: 'textarea', mono: true, required: true, value: b.body, help: 'Sous-ensemble géré : voir docs/PACK_FORMAT.md. Accolades, \\begin/\\end et $ sont vérifiés à la soumission.' }];
  if (kind === 'qcm') return [
    { name: 'topic', label: 'Thème', required: true, value: b.topic }, { name: 'chapter', label: 'Chapitre', required: true, value: b.chapter },
    { name: 'qkind', label: 'Type', type: 'select', options: ['single', 'multiple', 'true_false'], value: b.kind },
    { name: 'statement', label: 'Énoncé', type: 'textarea', required: true, value: b.statement },
    { name: 'choices', label: 'Choix', type: 'textarea', required: true, value: (b.choices ?? []).map((c) => (c.correct ? '* ' : '') + c.label).join('\n'), help: 'Une ligne par choix ; préfixer la ou les bonnes réponses par « * ».' },
    { name: 'explanation', label: 'Explication', type: 'textarea', value: b.explanation }, { name: 'difficulty', label: 'Difficulté (1 à 5)', type: 'number', min: 1, max: 5, value: b.difficulty }];
  if (kind === 'annale') return [
    { name: 'exam', label: 'Concours', required: true, value: b.exam }, { name: 'year', label: 'Année', type: 'number', required: true, value: b.year }, { name: 'atitle', label: 'Intitulé', required: true, value: b.title },
    { name: 'pdfUrl', label: 'Lien du sujet (https)', value: b.pdfUrl }, { name: 'solutionUrl', label: 'Lien du corrigé (https)', value: b.solutionUrl },
    { name: 'themes', label: 'Thèmes', type: 'textarea', value: (b.themes ?? []).map((t) => `${t.chapter} | ${t.count}`).join('\n'), help: 'Une ligne : chapitre | nombre de sujets. Aucun PDF n\'est stocké : seulement l\'index.' }];
  return [{ name: 'topics', label: 'Thèmes du programme', type: 'textarea', required: true, value: (b.topics ?? []).map((t) => [t.id, t.name, t.summary ?? ''].join(' | ')).join('\n'), help: 'Une ligne : identifiant | nom | résumé (facultatif).' }, ...common];
}
function toBody(kind, v) {
  const num = (x) => (x === '' || x == null ? undefined : Number(x));
  if (kind === 'lesson') return { topic: v.topic, format: 'latex', body: v.text, durationMin: num(v.durationMin) };
  if (kind === 'qcm') return { topic: v.topic, chapter: v.chapter, kind: v.qkind, statement: v.statement, choices: lines(v.choices).map((l) => ({ label: l.replace(/^\*\s*/, ''), correct: l.startsWith('*') })), explanation: v.explanation || undefined, difficulty: num(v.difficulty) };
  if (kind === 'annale') return { exam: v.exam, year: num(v.year), title: v.atitle, pdfUrl: v.pdfUrl || undefined, solutionUrl: v.solutionUrl || undefined, themes: lines(v.themes).map((l) => { const [chapter, count] = l.split('|').map((x) => x.trim()); return { chapter, count: Number(count) }; }) };
  return { topics: lines(v.topics).map((l) => { const [id, name, summary] = l.split('|').map((x) => x.trim()); return { id, name, ...(summary ? { summary } : {}) }; }) };
}
const srcToText = (s) => (s ?? []).map((x) => (x.url ? `${x.title} | ${x.url}` : x.title)).join('\n');
const textToSrc = (t) => lines(t).map((l) => { const [title, url] = l.split('|').map((x) => x.trim()); return { title, ...(url ? { url } : {}) }; });

async function contenus([id]) {
  if (id) return contenuDetail(id);
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const { items } = await api('GET', `/v1/admin/cms/items?${q}`);
  const { licenses } = await api('GET', '/v1/admin/licenses');
  const out = page('Contenus',
    h('p', { class: 'muted' }, 'Workflow : rédaction → relecture (2 relecteurs distincts, jamais l\'auteur) → validation → publication. Une annale ne se publie pas sans licence valide ; tout contenu publié cite ses sources.'),
    h('div', { class: 'row' }, ['', 'draft', 'in_review', 'validated', 'published', 'archived'].map((s) => h('a', { class: 'btn ghost small', href: `#/contenus${s ? `?status=${s}` : ''}` }, s ? STATUS_FR[s] : 'Tous'))),
    table([{ h: 'Titre', f: (i) => h('a', { href: `#/contenus/${i.id}` }, i.title) }, { h: 'Type', f: (i) => KIND_FR[i.kind] }, { h: 'Langue', f: (i) => i.lang }, { h: 'Statut', f: (i) => pill(STATUS_FR[i.status] ?? i.status, i.status === 'published' ? 'ok' : '') }, { h: 'Version', num: true, f: (i) => `v${i.currentVersion}${i.publishedVersion ? ` (en ligne : v${i.publishedVersion})` : ''}` }, { h: 'Mis à jour', f: (i) => fmtDate(i.updatedAt) }], items, 'Aucun contenu. Créez-en un ci-dessous ou utilisez l\'import en masse.'));
  if (can('cms.write')) {
    const holder = h('div');
    const kindSel = form([{ name: 'kind', label: 'Type de contenu', type: 'select', options: Object.entries(KIND_FR).map(([value, label]) => ({ value, label })) }], 'Nouveau', async (v) => { draw(v.kind); });
    const draw = (kind) => {
      holder.replaceChildren(form([
        { name: 'title', label: 'Titre', required: true }, { name: 'lang', label: 'Langue', type: 'select', options: ['fr', 'en', 'ar', 'pt'] }, { name: 'subject', label: 'Matière (code)', required: true }, { name: 'exam', label: 'Concours (facultatif)' },
        { name: 'licenseId', label: 'Licence', type: 'select', options: [{ value: '', label: '— aucune —' }, ...licenses.map((l) => ({ value: l.id, label: `${l.name} (${l.valid ? 'valide' : 'expirée'})` }))] },
        ...bodyFields(kind), { name: 'sources', label: 'Sources citées', type: 'textarea', help: 'Une ligne : titre | https://lien (facultatif).' }],
      'Créer le brouillon', async (v) => {
        const r = await api('POST', '/v1/admin/cms/items', { kind, title: v.title, lang: v.lang, subject: v.subject, exam: v.exam || null, licenseId: v.licenseId || null, body: toBody(kind, v), sources: textToSrc(v.sources) });
        toast('Brouillon créé'); location.hash = `#/contenus/${r.id}`;
      }));
    };
    out.push(h('h2', {}, 'Nouveau contenu'), kindSel, holder);
  }
  return out;
}

async function contenuDetail(id) {
  const i = await api('GET', `/v1/admin/cms/items/${id}`);
  const { licenses } = await api('GET', '/v1/admin/licenses');
  const order = ['draft', 'in_review', 'validated', 'published'];
  const idx = order.indexOf(i.status);
  const act = (path, body, ok) => async () => { if (await run(() => api('POST', `/v1/admin/cms/items/${id}/${path}`, body ?? {}), ok)) reload(); };
  const note = h('input', { id: 'note', placeholder: 'Note de relecture (obligatoire pour demander des modifications)', 'aria-label': 'Note de relecture' });
  const actions = h('div', { class: 'row' });
  if (i.status === 'draft' && can('cms.write')) actions.append(h('button', { class: 'btn', onclick: act('submit', {}, 'Soumis à la relecture') }, 'Soumettre à la relecture'));
  if (i.status === 'in_review' && can('cms.review')) actions.append(note, h('button', { class: 'btn', onclick: act('review', { decision: 'approve', note: note.value }, 'Relecture enregistrée') }, 'Approuver'), h('button', { class: 'btn ghost', onclick: () => act('review', { decision: 'changes', note: note.value }, 'Modifications demandées')() }, 'Demander des modifications'));
  if (i.status === 'in_review' && can('cms.publish')) actions.append(h('button', { class: 'btn', disabled: i.approvals < i.approvalsRequired, onclick: act('validate', {}, 'Contenu validé') }, `Valider (${i.approvals}/${i.approvalsRequired} relectures)`));
  if (i.status === 'validated' && can('cms.publish')) actions.append(h('button', { class: 'btn', onclick: act('publish', {}, 'Publié') }, 'Publier'));
  if (['published', 'validated'].includes(i.status) && can('cms.publish')) actions.append(h('button', { class: 'btn danger', onclick: () => confirm('Retirer ce contenu de la publication ?') && act('archive', {}, 'Archivé')() }, 'Archiver'));
  const r = i.reliability;
  const body = i.body;
  const editor = can('cms.write') ? form([
    { name: 'title', label: 'Titre', value: i.title, required: true },
    { name: 'licenseId', label: 'Licence', type: 'select', options: [{ value: '', label: '— aucune —' }, ...licenses.map((l) => ({ value: l.id, label: `${l.name} (${l.valid ? 'valide' : 'expirée'})` }))], value: i.licenseId ?? '' },
    ...bodyFields(i.kind, body), { name: 'sources', label: 'Sources citées', type: 'textarea', value: srcToText(i.sources), help: 'Une ligne : titre | https://lien' }],
  'Enregistrer une nouvelle version', async (v) => { await api('PUT', `/v1/admin/cms/items/${id}`, { title: v.title, licenseId: v.licenseId || null, body: toBody(i.kind, v), sources: textToSrc(v.sources) }); toast('Nouvelle version enregistrée (retour en rédaction)'); reload(); }) : h('pre', {}, JSON.stringify(body, null, 2));
  return [
    h('p', {}, h('a', { href: '#/contenus' }, '← Tous les contenus')),
    h('h1', {}, i.title), h('p', {}, pill(KIND_FR[i.kind]), ' ', pill(i.lang), ' ', i.subject && pill(i.subject), ' ', pill(`v${i.currentVersion}`), i.publishedVersion && pill(`en ligne : v${i.publishedVersion}`, 'ok')),
    h('ol', { class: 'steps', 'aria-label': 'Étapes du workflow' }, order.map((s, n) => h('li', { class: n < idx ? 'done' : n === idx ? 'cur' : '', 'aria-current': n === idx ? 'step' : false }, STATUS_FR[s]))),
    actions,
    h('div', { class: 'split' },
      h('section', { class: 'card' }, h('h2', {}, 'Score de fiabilité'), h('div', { class: 'kpi' }, h('div', { class: 'v' }, `${r.score} / 100`)), bar(r.score),
        h('ul', {}, h('li', {}, `Sources citées : ${r.parts.sources} / 45`), h('li', {}, `Relectures humaines distinctes : ${r.parts.reviews} / 40`), h('li', {}, `Licence : ${r.parts.license} / 10`), h('li', {}, `Aucune alerte de validation : ${r.parts.clean} / 5`)),
        h('p', { class: 'muted' }, 'Calculé à partir de faits vérifiables ; ce n\'est pas un jugement sur l\'exactitude du contenu.')),
      h('section', { class: 'card' }, h('h2', {}, 'Contrôles'),
        i.licenseId ? h('p', {}, 'Licence : ', i.licenseValid ? pill('valide', 'ok') : pill('expirée ou introuvable', 'bad')) : i.kind === 'annale' ? h('p', {}, pill('licence manquante : publication bloquée', 'bad')) : h('p', { class: 'muted' }, 'Aucune licence liée.'),
        i.validation.errors.length ? h('ul', {}, i.validation.errors.map((e) => h('li', { class: 'msg' }, `${e.path} : ${e.message}`))) : h('p', {}, pill('Structure valide', 'ok')),
        i.validation.warnings.length ? h('ul', {}, i.validation.warnings.map((e) => h('li', {}, `Avertissement — ${e.path} : ${e.message}`))) : null)),
    h('h2', {}, 'Contenu'), editor,
    h('h2', {}, 'Relectures'), table([{ h: 'Version', num: true, f: (x) => x.version }, { h: 'Décision', f: (x) => (x.decision === 'approve' ? pill('Approuvé', 'ok') : pill('Modifications', 'warn')) }, { h: 'Note', f: (x) => x.note ?? '' }, { h: 'Date', f: (x) => fmtDate(x.created_at) }], i.reviews, 'Aucune relecture.'),
    h('h2', {}, 'Versions'), table([{ h: 'Version', num: true, f: (v) => v.version }, { h: 'Date', f: (v) => fmtDate(v.created_at) }, { h: '', f: (v) => can('cms.write') && v.version !== i.currentVersion ? h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/cms/items/${id}/restore`, { version: v.version }), `Version ${v.version} restaurée`)) reload(); } }, 'Restaurer') : '' }], i.versions)];
}

// ---- Licences
async function licences() {
  const { licenses } = await api('GET', '/v1/admin/licenses');
  const out = page('Registre des licences',
    h('p', { class: 'muted' }, 'Toute annale ou contenu tiers doit être rattaché à une licence valide avant publication. Ce registre ne remplace pas un avis juridique : conservez les justificatifs.'),
    table([{ h: 'Licence', f: (l) => l.name }, { h: 'Titulaire', f: (l) => l.holder }, { h: 'Périmètre', f: (l) => l.scope ?? '' }, { h: 'Validité', f: (l) => `${l.validFrom ?? '…'} → ${l.validUntil ?? 'sans fin'}` }, { h: 'État', f: (l) => (l.valid ? pill('valide', 'ok') : pill('expirée', 'bad')) }, { h: 'Justificatif', f: (l) => (l.evidenceUrl ? h('a', { href: l.evidenceUrl, rel: 'noopener noreferrer' }, 'lien') : '—') }], licenses, 'Aucune licence enregistrée : aucune annale ne peut être publiée.'));
  if (can('license.manage')) out.push(h('h2', {}, 'Ajouter une licence'), form([
    { name: 'name', label: 'Nom de la licence / accord', required: true }, { name: 'holder', label: 'Titulaire des droits', required: true }, { name: 'scope', label: 'Périmètre (ex. annales ISE 2015-2024)' },
    { name: 'validFrom', label: 'Valide à partir du', type: 'date' }, { name: 'validUntil', label: 'Valide jusqu\'au', type: 'date' }, { name: 'evidenceUrl', label: 'Lien du justificatif (https)' }, { name: 'terms', label: 'Conditions', type: 'textarea' }],
  'Enregistrer', async (v) => { await api('POST', '/v1/admin/licenses', Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x || null]))); toast('Licence enregistrée'); reload(); }));
  return out;
}

// ---- Import
function importer() {
  const result = h('div', { 'aria-live': 'polite' });
  const show = (r, err) => result.replaceChildren(err ? h('p', { class: 'msg', role: 'alert' }, explain(err)) : h('pre', {}, JSON.stringify(r, null, 2)), err?.body?.errors ? table([{ h: 'Chemin', f: (e) => e.path }, { h: 'Problème', f: (e) => e.message }], err.body.errors) : '');
  const file = h('input', { type: 'file', id: 'imp-file', accept: '.json,.csv,application/json,text/csv' });
  const f = form([
    { name: 'format', label: 'Format', type: 'select', options: [{ value: 'json', label: 'JSON — pack mozlearn-pack (schéma 1)' }, { value: 'csv', label: 'CSV — QCM' }] },
    { name: 'lang', label: 'Langue (CSV)', type: 'select', options: ['fr', 'en', 'ar', 'pt'] }, { name: 'subject', label: 'Matière (CSV)' }, { name: 'exam', label: 'Concours (CSV, facultatif)' },
    { name: 'content', label: 'Contenu', type: 'textarea', mono: true, required: true, help: 'Collez le contenu ou choisissez un fichier ci-dessous. CSV : colonnes topic, chapter, statement, choice1…choiceN, correct (1 ou 1|3), explanation, difficulty.' },
    { name: 'dry', label: 'Vérifier seulement (aucune écriture)', type: 'checkbox', value: true }], 'Lancer', async (v) => {
    try { show(await api('POST', '/v1/admin/import', { format: v.format, lang: v.lang, subject: v.subject, exam: v.exam || undefined, content: v.content, dryRun: v.dry })); } catch (e) { show(null, e); }
  });
  file.addEventListener('change', async () => { const t = await file.files[0]?.text(); if (t != null) { f.querySelector('[name=content]').value = t; f.querySelector('[name=format]').value = file.files[0].name.endsWith('.csv') ? 'csv' : 'json'; } });
  return page('Import en masse',
    h('p', { class: 'muted' }, 'Validation identique à celle de scripts/validate-pack.mjs (structure, QCM, LaTeX). Si une seule erreur est trouvée, rien n\'est écrit. Les éléments importés arrivent en brouillon : relecture et validation humaines obligatoires.'),
    h('div', { class: 'field' }, h('label', { for: 'imp-file' }, 'Fichier (facultatif)'), file), f, h('h2', {}, 'Résultat'), result);
}

// ---- Packs
async function packs() {
  const { packs: list } = await api('GET', '/v1/admin/packs');
  const out = page('Packs de contenu',
    h('p', { class: 'muted' }, 'Un pack est construit uniquement à partir des éléments publiés. Il est validé, haché en SHA-256 et versionné ; les anciennes versions restent téléchargeables pour les mises à jour en cours.'),
    table([{ h: 'Identifiant', f: (p) => p.id }, { h: 'Titre', f: (p) => p.title }, { h: 'Langue', f: (p) => p.lang }, { h: 'Matière', f: (p) => p.subject }, { h: 'Accès', f: (p) => pill(p.access === 'premium' ? 'Premium' : 'Gratuit') }, { h: 'Version', num: true, f: (p) => p.version }, { h: 'État', f: (p) => (p.withdrawn ? pill('retiré', 'warn') : pill('en ligne', 'ok')) }, { h: '', f: (p) => can('packs.publish') && h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/packs/${p.id}/withdraw`, { withdrawn: !p.withdrawn }), 'Mis à jour')) reload(); } }, p.withdrawn ? 'Remettre en ligne' : 'Retirer') }], list, 'Aucun pack publié.'));
  if (can('packs.publish')) out.push(h('h2', {}, 'Publier un pack (nouvelle version)'), form([
    { name: 'id', label: 'Identifiant du pack', required: true, placeholder: 'ise-maths-fr' }, { name: 'title', label: 'Titre', required: true }, { name: 'lang', label: 'Langue', type: 'select', options: ['fr', 'en', 'ar', 'pt'] }, { name: 'subject', label: 'Matière (code)', required: true }, { name: 'exam', label: 'Concours (facultatif)' },
    { name: 'access', label: 'Accès', type: 'select', options: [{ value: 'free', label: 'Gratuit' }, { value: 'premium', label: 'Premium (droit d\'accès requis)' }] }],
  'Construire et publier', async (v) => { const r = await api('POST', '/v1/admin/packs/publish', { ...v, exam: v.exam || null }); toast(`Pack ${r.id} v${r.version} publié (${r.items} élément(s), ${r.sizeBytes} octets)`); reload(); }));
  return out;
}

// ---- Catalogue
async function catalogue() {
  const [{ exams }, { reports }] = await Promise.all([api('GET', '/v1/catalog/exams'), can('moderation') ? api('GET', '/v1/admin/catalog/reports') : { reports: [] }]);
  const out = page('Catalogue des concours',
    h('p', { class: 'muted' }, 'Toute donnée saisie reste « non vérifiée » jusqu\'à validation par une autre personne. Chaque date cite sa source et son historique est conservé.'),
    table([{ h: 'Identifiant', f: (e) => e.id }, { h: 'Concours', f: (e) => e.name }, { h: 'Pays', f: (e) => e.country }, { h: 'Vérifié', f: (e) => (e.verified ? pill('oui', 'ok') : pill('non', 'warn')) }, { h: '', f: (e) => can('catalog.verify') && !e.verified ? h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/catalog/exams/${e.id}/verify`, {}), 'Vérifié')) reload(); } }, 'Vérifier') : '' }], exams, 'Aucun concours : saisissez-en un ci-dessous.'));
  for (const e of exams.slice(0, 20)) {
    const d = await api('GET', `/v1/catalog/exams/${e.id}`);
    out.push(h('h3', {}, `Dates — ${e.name}`), table([{ h: 'Type', f: (x) => x.kind }, { h: 'Date', f: (x) => x.date }, { h: 'Source', f: (x) => x.source }, { h: 'Vérifié', f: (x) => (x.verified ? pill('oui', 'ok') : pill('non', 'warn')) }, { h: '', f: (x) => can('catalog.verify') && !x.verified ? h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/catalog/events/${x.id}/verify`, {}), 'Date vérifiée')) reload(); } }, 'Vérifier') : '' }], d.events, 'Aucune date.'));
  }
  if (can('catalog.write')) out.push(h('h2', {}, 'Saisir un concours'), form([{ name: 'id', label: 'Identifiant', required: true }, { name: 'country', label: 'Pays (ISO, ex. MZ)', required: true, maxlength: 2 }, { name: 'name', label: 'Nom', required: true }, { name: 'sourceUrl', label: 'Source officielle (https)' }], 'Enregistrer', async (v) => { await api('PUT', `/v1/admin/catalog/exams/${v.id}`, { country: v.country.toUpperCase(), name: v.name, sourceUrl: v.sourceUrl || null }); toast('Enregistré (non vérifié)'); reload(); }),
    h('h2', {}, 'Saisir ou modifier une date'), form([{ name: 'id', label: 'Identifiant de la date', required: true }, { name: 'examId', label: 'Concours (identifiant)', required: true }, { name: 'kind', label: 'Type', type: 'select', options: ['registration_open', 'registration_close', 'exam', 'results', 'other'] }, { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'source', label: 'Source (obligatoire)', required: true }, { name: 'label', label: 'Libellé' }], 'Enregistrer', async (v) => { await api('PUT', `/v1/admin/catalog/events/${v.id}`, { ...v, label: v.label || null }); toast('Date enregistrée (non vérifiée)'); reload(); }));
  if (can('moderation')) out.push(h('h2', {}, 'Signalements des utilisateurs'), table([{ h: 'Type', f: (r) => r.kind }, { h: 'Concours', f: (r) => r.exam_id ?? '—' }, { h: 'Message', f: (r) => r.message }, { h: 'Statut', f: (r) => r.status }, { h: '', f: (r) => r.status === 'open' && h('span', { class: 'row' }, ['fixed', 'rejected'].map((s) => h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/catalog/reports/${r.id}`, { status: s }), 'Traité')) reload(); } }, s === 'fixed' ? 'Corrigé' : 'Rejeté'))) }], reports, 'Aucun signalement.'));
  return out;
}

// ---- Paiements
async function paiements() {
  const [{ plans }, { payments, refundRequests }] = await Promise.all([api('GET', '/v1/admin/plans'), api('GET', '/v1/admin/payments')]);
  const out = page('Paiements et plans',
    h('p', { class: 'muted' }, 'Un droit d\'accès n\'est accordé que par une notification signée du fournisseur ou par la réconciliation. Aucun prix n\'est préconfiguré : les plans sont définis ici par le propriétaire du produit.'),
    h('h2', {}, 'Plans'), table([{ h: 'Code', f: (p) => p.code }, { h: 'Titre', f: (p) => p.title }, { h: 'Type', f: (p) => p.kind }, { h: 'Prix', f: (p) => (p.priceAmount == null ? 'Non communiqué' : `${p.priceAmount} ${p.priceCurrency}`) }, { h: 'Pays', f: (p) => p.country }, { h: 'Durée', f: (p) => (p.durationDays ? `${p.durationDays} j` : p.examDate ?? '—') }, { h: 'Actif', f: (p) => (p.active ? 'oui' : 'non') }], plans, 'Aucun plan : rien n\'est payable.'),
    h('h2', {}, 'Paiements récents'), table([{ h: 'Date', f: (p) => fmtDate(p.createdAt) }, { h: 'Paiement', f: (p) => p.id }, { h: 'Plan', f: (p) => p.planId }, { h: 'Montant', f: (p) => `${p.amount} ${p.currency}` }, { h: 'État', f: (p) => pill(p.state, p.state === 'confirmed' ? 'ok' : ['failed', 'disputed'].includes(p.state) ? 'bad' : '') }, { h: '', f: (p) => can('payments.refund') && p.state === 'confirmed' ? h('button', { class: 'btn danger small', onclick: async () => { if (confirm('Rembourser ce paiement et révoquer le droit d\'accès ?') && await run(() => api('POST', `/v1/admin/payments/${p.id}/refund`, {}), 'Remboursé')) reload(); } }, 'Rembourser') : '' }], payments, 'Aucun paiement.'),
    h('h2', {}, 'Demandes de remboursement'), table([{ h: 'Paiement', f: (r) => r.payment_id }, { h: 'Motif', f: (r) => r.reason ?? '' }, { h: 'Date', f: (r) => fmtDate(r.created_at) }], refundRequests, 'Aucune demande.'));
  if (can('payments.refund')) out.push(h('h2', {}, 'Réconciliation'), h('p', { class: 'muted' }, 'Interroge le fournisseur pour les paiements restés « en attente » (notification perdue). Idempotent.'),
    h('button', { class: 'btn', onclick: async () => { const r = await run(() => api('POST', '/v1/admin/payments/reconcile', { olderThanMin: 10 })); if (r) { toast(`${r.checked} vérifié(s), ${r.confirmed} confirmé(s), ${r.failed} échoué(s), ${r.expired} expiré(s)`); reload(); } } }, 'Lancer la réconciliation'));
  if (can('plans.manage')) out.push(h('h2', {}, 'Créer ou modifier un plan'), form([{ name: 'id', label: 'Identifiant', required: true }, { name: 'code', label: 'Code', required: true }, { name: 'title', label: 'Titre', required: true }, { name: 'kind', label: 'Type', type: 'select', options: ['free', 'monthly', 'annual', 'exam_pack', 'day', 'week', 'family', 'school'] }, { name: 'priceAmount', label: 'Prix (laisser vide = non communiqué)', type: 'number', step: 'any', min: 0 }, { name: 'priceCurrency', label: 'Devise ISO (ex. MZN)', maxlength: 3 }, { name: 'country', label: 'Pays (* = tous)', value: '*' }, { name: 'durationDays', label: 'Durée (jours)', type: 'number', min: 1 }, { name: 'examDate', label: 'ou date d\'examen', type: 'date' }, { name: 'active', label: 'Actif', type: 'checkbox', value: true }],
    'Enregistrer le plan', async (v) => { await api('POST', '/v1/admin/plans', { id: v.id, code: v.code, title: v.title, kind: v.kind, priceAmount: v.priceAmount === '' ? null : Number(v.priceAmount), priceCurrency: v.priceCurrency ? v.priceCurrency.toUpperCase() : null, country: v.country || '*', durationDays: v.durationDays ? Number(v.durationDays) : null, examDate: v.examDate || null, active: v.active }); toast('Plan enregistré'); reload(); }));
  return out;
}

// ---- Utilisateurs
async function utilisateurs() {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '').get('q') ?? '';
  const { users } = await api('GET', `/v1/admin/users?q=${encodeURIComponent(q)}`);
  const out = page('Utilisateurs et rôles',
    h('p', { class: 'muted' }, 'Rôles : apprenant, auteur, relecteur, éditeur, modérateur, support, administrateur. Les coordonnées sont masquées sauf pour l\'administrateur ; chaque changement est inscrit au journal d\'audit.'),
    h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); location.hash = `#/utilisateurs?q=${encodeURIComponent(e.target.q.value)}`; } }, h('label', { for: 'uq', class: 'muted' }, 'Rechercher'), h('input', { id: 'uq', name: 'q', value: q, placeholder: 'e-mail, téléphone, nom ou identifiant' }), h('button', { class: 'btn', type: 'submit' }, 'Chercher')),
    table([{ h: 'Compte', f: (u) => u.email ?? u.phone ?? u.id }, { h: 'Pays', f: (u) => u.country ?? '—' }, { h: 'Statut', f: (u) => (u.status === 'active' ? pill('actif', 'ok') : pill('suspendu', 'bad')) }, { h: 'Mineur', f: (u) => (u.isMinor ? pill(u.guardianVerified ? 'accord parental' : 'sans accord', u.guardianVerified ? 'ok' : 'warn') : '—') },
      { h: 'Rôles', f: (u) => (can('users.manage') ? roleEditor(u) : u.roles.map((r) => ROLE_FR[r]).join(', ')) },
      { h: 'Actions', f: (u) => can('users.manage') && u.id !== me.id ? h('span', { class: 'row' }, h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/users/${u.id}/logout`, {}), 'Sessions fermées')) reload(); } }, 'Déconnecter'), h('button', { class: `btn small ${u.status === 'active' ? 'danger' : 'ghost'}`, onclick: async () => { if (confirm(u.status === 'active' ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?') && await run(() => api('POST', `/v1/admin/users/${u.id}/suspend`, { suspended: u.status === 'active' }), 'Mis à jour')) reload(); } }, u.status === 'active' ? 'Suspendre' : 'Réactiver')) : '' }], users, 'Aucun utilisateur.'));
  return out;
}
function roleEditor(u) {
  const boxes = ROLES.filter((r) => r !== 'learner').map((r) => { const id = `r-${u.id}-${r}`; return h('span', {}, h('input', { type: 'checkbox', id, value: r, checked: u.roles.includes(r) }), ' ', h('label', { for: id }, ROLE_FR[r]), ' '); });
  return h('div', {}, h('div', { class: 'row' }, boxes), h('button', { class: 'btn small', onclick: async (e) => { const roles = [...e.target.parentElement.querySelectorAll('input:checked')].map((i) => i.value); if (await run(() => api('PUT', `/v1/admin/users/${u.id}/roles`, { roles }), 'Rôles mis à jour')) reload(); } }, 'Enregistrer les rôles'));
}

// ---- Tickets
async function tickets([id]) {
  if (id) {
    const t = await api('GET', `/v1/admin/tickets/${id}`);
    return [h('p', {}, h('a', { href: '#/tickets' }, '← Tickets')), h('h1', {}, `${t.ref} — ${t.subject}`), h('p', {}, pill(t.status), ' ', pill(t.category), ' ', fmtDate(t.created_at)), h('div', { class: 'card' }, h('p', {}, t.body)),
      t.report ? h('details', {}, h('summary', {}, 'Rapport technique joint'), h('pre', {}, JSON.stringify(t.report, null, 2))) : null,
      h('h2', {}, 'Échanges'), t.messages.length ? t.messages.map((m) => h('div', { class: 'card' }, h('strong', {}, m.staff ? 'Équipe' : 'Utilisateur'), ` · ${fmtDate(m.created_at)}`, h('p', {}, m.body))) : Empty('Aucun message.'),
      form([{ name: 'body', label: 'Réponse', type: 'textarea', required: true }], 'Envoyer', async (v) => { await api('POST', `/v1/admin/tickets/${id}/reply`, v); toast('Réponse envoyée'); reload(); }),
      h('div', { class: 'row' }, ['open', 'pending', 'closed'].map((s) => h('button', { class: 'btn ghost', onclick: async () => { if (await run(() => api('PUT', `/v1/admin/tickets/${id}`, { status: s }), 'Statut mis à jour')) reload(); } }, `Marquer « ${s} »`)))];
  }
  const { tickets: list } = await api('GET', '/v1/admin/tickets');
  const st = await fetch('/v1/status').then((r) => r.json());
  return page('Tickets de support', table([{ h: 'Référence', f: (t) => h('a', { href: `#/tickets/${t.id}` }, t.ref) }, { h: 'Sujet', f: (t) => t.subject }, { h: 'Catégorie', f: (t) => t.category }, { h: 'Statut', f: (t) => pill(t.status, t.status === 'open' ? 'warn' : '') }, { h: 'Mis à jour', f: (t) => fmtDate(t.updated_at) }], list, 'Aucun ticket.'),
    h('h2', {}, 'Page de statut du service'), h('p', {}, 'État actuel publié : ', pill(st.state), st.message ? ` ${st.message}` : ''),
    form([{ name: 'state', label: 'État', type: 'select', options: [{ value: 'ok', label: 'Opérationnel' }, { value: 'degraded', label: 'Dégradé' }, { value: 'outage', label: 'Panne' }] }, { name: 'message', label: 'Message public' }], 'Publier le statut', async (v) => { await api('PUT', '/v1/admin/status', { ...v, message: v.message || null }); toast('Statut publié'); reload(); }));
}

// ---- Base de connaissances
async function kb() {
  const { articles } = await api('GET', '/v1/admin/kb');
  return page('Base de connaissances', h('p', { class: 'muted' }, 'Les articles publiés sont visibles dans l\'application (GET /v1/kb). Les brouillons restent privés. Une relecture humaine est recommandée avant publication.'),
    table([{ h: 'Identifiant', f: (a) => a.slug }, { h: 'Titre', f: (a) => a.title }, { h: 'Langue', f: (a) => a.lang }, { h: 'Statut', f: (a) => pill(a.status === 'published' ? 'publié' : 'brouillon', a.status === 'published' ? 'ok' : '') }, { h: 'Mis à jour', f: (a) => fmtDate(a.updated_at) }], articles, 'Aucun article.'),
    h('h2', {}, 'Créer ou modifier un article'), form([{ name: 'slug', label: 'Identifiant (minuscules, tirets)', required: true }, { name: 'lang', label: 'Langue', type: 'select', options: ['fr', 'en', 'ar', 'pt'] }, { name: 'title', label: 'Titre', required: true }, { name: 'body', label: 'Texte', type: 'textarea', required: true }, { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'draft', label: 'Brouillon' }, { value: 'published', label: 'Publié' }] }], 'Enregistrer', async (v) => { await api('PUT', `/v1/admin/kb/${v.slug}`, v); toast('Article enregistré'); reload(); }));
}

// ---- Flags et A/B
async function experiences() {
  const [{ flags }, { experiments }] = await Promise.all([api('GET', '/v1/admin/flags'), api('GET', '/v1/admin/experiments')]);
  return page('Feature flags et A/B testing',
    h('h2', {}, 'Feature flags'), h('p', { class: 'muted' }, 'Déploiement progressif déterministe : un même utilisateur reste toujours du même côté.'),
    table([{ h: 'Clé', f: (f) => f.key }, { h: 'Description', f: (f) => f.description ?? '' }, { h: 'Actif', f: (f) => (f.enabled ? pill('oui', 'ok') : pill('non')) }, { h: 'Déploiement', num: true, f: (f) => `${f.rolloutPercent} %` }, { h: 'Pays', f: (f) => f.countries.join(', ') || 'tous' }], flags, 'Aucun flag.'),
    form([{ name: 'key', label: 'Clé (minuscules, _ . -)', required: true }, { name: 'description', label: 'Description' }, { name: 'enabled', label: 'Activé', type: 'checkbox' }, { name: 'rolloutPercent', label: 'Pourcentage d\'utilisateurs (0-100)', type: 'number', min: 0, max: 100, value: 100 }, { name: 'countries', label: 'Pays (ISO séparés par des virgules ; vide = tous)' }], 'Enregistrer le flag', async (v) => { await api('PUT', `/v1/admin/flags/${v.key}`, { description: v.description || null, enabled: v.enabled, rolloutPercent: Number(v.rolloutPercent), countries: v.countries.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean) }); toast('Flag enregistré'); reload(); }),
    h('h2', {}, 'Expériences A/B'), h('p', { class: 'muted' }, 'Chiffres bruts (expositions, conversions) : aucun test de significativité n\'est affiché, à interpréter avec prudence.'),
    experiments.length ? experiments.map((e) => h('div', { class: 'card' }, h('h3', {}, `${e.key} `, pill(e.status, e.status === 'running' ? 'ok' : '')), e.description && h('p', {}, e.description),
      table([{ h: 'Variante', f: (v) => v.name }, { h: 'Poids', num: true, f: (v) => v.weight }, { h: 'Expositions', num: true, f: (v) => v.exposures }, { h: 'Conversions', num: true, f: (v) => v.conversions }, { h: 'Taux', num: true, f: (v) => pct(v.rate) }], e.variants),
      e.status === 'running' && h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/experiments/${e.key}/stop`, {}), 'Arrêtée')) reload(); } }, 'Arrêter'))) : Empty('Aucune expérience.'),
    form([{ name: 'key', label: 'Clé', required: true }, { name: 'description', label: 'Description' }, { name: 'variants', label: 'Variantes', type: 'textarea', required: true, value: 'a | 1\nb | 1', help: 'Une ligne : nom | poids' }], 'Créer l\'expérience', async (v) => { await api('POST', '/v1/admin/experiments', { key: v.key, description: v.description || null, variants: lines(v.variants).map((l) => { const [name, weight] = l.split('|').map((x) => x.trim()); return { name, weight: Number(weight || 1) }; }) }); toast('Expérience créée'); reload(); }));
}

// ---- Modération
async function moderation() {
  const q = await api('GET', '/v1/admin/moderation/queue');
  const decide = (id, decision) => async () => { if (await run(() => api('POST', `/v1/admin/moderation/posts/${id}`, { decision }), 'Décision enregistrée')) reload(); };
  return page('Modération',
    h('p', { class: 'muted' }, 'Modération automatique (coordonnées, liens, mots interdits configurés) puis humaine. Les signalements graves (mineur, arnaque, données personnelles) sont escaladés et masquent le message immédiatement.'),
    h('h2', {}, 'Messages retenus ou masqués'), table([{ h: 'Message', f: (p) => h('div', {}, p.title && h('strong', {}, p.title), h('div', {}, p.body)) }, { h: 'Statut', f: (p) => pill(p.status, 'warn') }, { h: 'Alertes', f: (p) => p.flags.join(', ') || '—' }, { h: 'Date', f: (p) => fmtDate(p.created_at) }, { h: 'Décision', f: (p) => h('span', { class: 'row' }, h('button', { class: 'btn small', onclick: decide(p.id, 'approve') }, 'Approuver'), h('button', { class: 'btn ghost small', onclick: decide(p.id, 'hide') }, 'Masquer'), h('button', { class: 'btn danger small', onclick: decide(p.id, 'reject') }, 'Rejeter')) }], q.posts, 'File vide : rien à modérer.'),
    h('h2', {}, 'Signalements ouverts'), table([{ h: 'Motif', f: (r) => h('span', {}, r.escalated ? pill('escaladé', 'bad') : '', ' ', r.reason) }, { h: 'Cible', f: (r) => `${r.kind} ${r.target}` }, { h: 'Note', f: (r) => r.note ?? '' }, { h: '', f: (r) => h('span', { class: 'row' }, ['handled', 'dismissed'].map((s) => h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/moderation/reports/${r.id}`, { status: s }), 'Traité')) reload(); } }, s === 'handled' ? 'Traité' : 'Classer sans suite'))) }], q.reports, 'Aucun signalement.'),
    h('h2', {}, 'Signalements de réponses IA'), table([{ h: 'Motif', f: (r) => r.reason }, { h: 'Note', f: (r) => r.note ?? '' }, { h: '', f: (r) => h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/moderation/ai-reports/${r.id}`, {}), 'Traité')) reload(); } }, 'Traité') }], q.aiReports, 'Aucun signalement IA.'),
    h('h2', {}, 'Messages de tutorat retenus'), table([{ h: 'Message', f: (m) => m.body }, { h: 'Date', f: (m) => fmtDate(m.created_at) }], q.heldMessages, 'Aucun message retenu.'));
}
async function tuteurs() {
  const { tutors } = await api('GET', '/v1/admin/tutors');
  return page('Vérification des tuteurs', h('p', { class: 'muted' }, 'Le statut « vérifié » n\'est jamais décidé par l\'application ni par le tuteur : seulement ici, après contrôle des justificatifs, par une autre personne que le tuteur.'),
    table([{ h: 'Pseudonyme', f: (t) => t.pseudonym }, { h: 'Matières', f: (t) => t.subjects.join(', ') }, { h: 'Note', num: true, f: (t) => (t.ratingAvg == null ? '—' : `${t.ratingAvg} (${t.ratingCount})`) }, { h: 'Statut', f: (t) => (t.verification === 'verified' ? pill('vérifié', 'ok') : pill('non vérifié', 'warn')) }, { h: '', f: (t) => h('button', { class: 'btn ghost small', onclick: async () => { if (await run(() => api('POST', `/v1/admin/tutors/${t.id}/verification`, { verification: t.verification === 'verified' ? 'unverified' : 'verified' }), 'Statut mis à jour')) reload(); } }, t.verification === 'verified' ? 'Retirer la vérification' : 'Marquer vérifié') }], tutors, 'Aucune candidature.'));
}

// ---- Abus et audit
async function abus() {
  const hours = Number(new URLSearchParams(location.hash.split('?')[1] ?? '').get('hours') ?? 24);
  const a = await api('GET', `/v1/admin/abuse?hours=${hours}`);
  return page('Détection d\'abus',
    h('p', { class: 'muted' }, `Signaux réels des ${a.windowHours} dernières heures : limitations de débit, codes OTP erronés, signatures de webhook invalides, écarts de paiement, rejeu de jetons. Les sujets sont des empreintes, jamais des adresses IP.`),
    h('div', { class: 'row' }, [1, 24, 168].map((x) => h('a', { class: 'btn ghost small', href: `#/abus?hours=${x}` }, x === 168 ? '7 jours' : `${x} h`))),
    h('h2', {}, 'Par type'), table([{ h: 'Type', f: (r) => r.kind }, { h: 'Occurrences', num: true, f: (r) => r.n }], a.byKind, 'Aucun signal sur la période.'),
    h('h2', {}, 'Sujets récurrents (3 occurrences ou plus)'), table([{ h: 'Type', f: (r) => r.kind }, { h: 'Empreinte', f: (r) => r.subject }, { h: 'Occurrences', num: true, f: (r) => r.n }], a.topSubjects, 'Aucun sujet récurrent.'),
    h('h2', {}, 'Fraude possible'), table([{ h: 'Date', f: (r) => fmtDate(r.ts) }, { h: 'Type', f: (r) => pill(r.kind, 'bad') }, { h: 'Détail', f: (r) => r.meta ?? '' }], a.suspectedFraud, 'Aucun indice de fraude.'));
}
async function audit() {
  const [{ entries }, v] = await Promise.all([api('GET', '/v1/admin/audit?limit=200'), api('GET', '/v1/admin/audit/verify')]);
  return page('Journal d\'audit', h('p', {}, 'Intégrité de la chaîne de hachage : ', v.ok ? pill(`intacte (${v.count} entrées)`, 'ok') : pill(`ALTÉRÉE à l'entrée ${v.brokenAt}`, 'bad')),
    table([{ h: 'Date', f: (e) => fmtDate(e.ts) }, { h: 'Acteur', f: (e) => e.actor_id ?? 'système' }, { h: 'Action', f: (e) => e.action }, { h: 'Cible', f: (e) => e.target ?? '' }, { h: 'Détail', f: (e) => e.meta ?? '' }], entries, 'Journal vide.'));
}

export const views = { tableau, experiences, abus, contenus, licences, import: importer, packs, catalogue, moderation, tuteurs, tickets, kb, paiements, utilisateurs, audit };
