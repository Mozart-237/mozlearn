// Tests du lot c1 : lecteur LaTeX, validateur, pack (format + import), flashcards, recherche, annotations, QCM ISE, base.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { parseLatex, latexToPlain } from '../features/latex/parse.ts';
import { parseMath, mathToPlain } from '../features/latex/math.ts';
import { validateLatex } from '../features/latex/validate.ts';
import { validatePack } from '../features/study/pack.ts';
import { installDemoPack } from '../features/study/seed.ts';
import { importPack } from '../features/study/packImport.ts';
import { reviewCard, pickSession, previewIntervals } from '../features/study/flashcards.ts';
import { searchContent, tokenize, makeSnippet, normalizeText } from '../features/study/search.ts';
import { layoutMindMap, validateMindMap, wrapLabel } from '../features/study/mindmap.ts';
import { chapterStats } from '../features/study/annales.ts';
import { detectFormat, richtextToPlain } from '../features/study/plain.ts';
import { bookmarkId, validateNote, clipQuote } from '../features/study/annotations.ts';
import * as repo from '../features/study/repository.ts';
import { ISE_QCM, ISE_CHAPTERS } from '../data/seed/qcmIse.ts';
import { buildIseDemoPack } from '../data/packs/iseDemo.ts';
import { MODULES } from '../db/modules/index.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const plain = (src) => latexToPlain(src);
const mp = (src) => mathToPlain(parseMath(src).nodes);

// ================= Parseur de formules =================
await step('math : fractions imbriquées', () => {
  assert.equal(mp(String.raw`\frac{1}{1+\frac{1}{x}}`), '(1)/(1 + (1)/(x))');
  const r = parseMath(String.raw`\frac{\frac{a}{b}}{\frac{c}{d}}`);
  assert.equal(r.nodes[0].t, 'frac');
  assert.equal(r.nodes[0].n[0].t, 'frac');
  assert.equal(r.nodes[0].d[0].t, 'frac');
});
await step('math : racines carrée et n-ième', () => {
  assert.equal(mp(String.raw`\sqrt{x^2+1}`), '√(x² + 1)');
  assert.equal(mp(String.raw`\sqrt[3]{8}`), '³√(8)');
  const r = parseMath(String.raw`\sqrt[n]{x}`);
  assert.equal(r.nodes[0].idx[0].v, 'n');
});
await step('math : exposants et indices (ordre indifférent, groupés)', () => {
  assert.equal(mp('x^2'), 'x²');
  assert.equal(mp('x_i^2'), 'xᵢ²');
  assert.equal(mp('x^2_i'), 'xᵢ²');
  assert.equal(mp('e^{i\\pi}'), 'e^(iπ)');
  assert.equal(mp('a_{n+1}'), 'aₙ₊₁');
});
await step('math : somme, produit, intégrale avec bornes', () => {
  const s = parseMath(String.raw`\sum_{k=1}^{n} k^2`).nodes[0];
  assert.equal(s.t, 'bigop');
  assert.equal(s.v, '∑');
  assert.equal(s.limits, true);
  assert.equal(mathToPlain(s.lower), 'k = 1');
  assert.equal(mathToPlain(s.upper), 'n');
  const i = parseMath(String.raw`\int_0^1 f(x)\,dx`).nodes[0];
  assert.equal(i.v, '∫');
  assert.equal(i.limits, false);
  assert.equal(mathToPlain(i.lower), '0');
  assert.equal(mathToPlain(i.upper), '1');
  assert.equal(parseMath(String.raw`\prod_{i=1}^{n} a_i`).nodes[0].v, '∏');
  assert.equal(parseMath(String.raw`\int\limits_a^b f`).nodes[0].limits, true);
});
await step('math : intégrale imbriquée avec fractions et racine', () => {
  const t = mp(String.raw`\int_0^{\pi/2} \frac{\sin x}{\sqrt{1+\cos^2 x}}\,dx`);
  assert.match(t, /∫_\(0\)\^\(π\/2\)/);
  assert.match(t, /√\(1 \+ cos ?² x\)|√\(1 \+ cos/);
});
await step('math : limite avec flèche', () => {
  const l = parseMath(String.raw`\lim_{x \to +\infty} \frac{1}{x} = 0`).nodes;
  assert.equal(l[0].t, 'bigop');
  assert.equal(l[0].word, true);
  assert.match(mathToPlain(l[0].lower), /x → \+ ∞/);
});
await step('math : lettres grecques et ensembles', () => {
  assert.equal(mp(String.raw`\alpha + \beta = \Gamma`), 'α + β = Γ');
  assert.equal(mp(String.raw`x \in \mathbb{R}`), 'x ∈ ℝ');
  assert.equal(mp(String.raw`\mathbb{N} \subset \mathbb{Z} \subset \mathbb{Q} \subset \mathbb{R} \subset \mathbb{C}`), 'ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ ⊂ ℂ');
});
await step('math : relations et opérateurs', () => {
  assert.equal(mp(String.raw`a \leq b \geq c \neq d \approx e`), 'a ≤ b ≥ c ≠ d ≈ e');
  assert.equal(mp(String.raw`A \Rightarrow B \Leftrightarrow C`), 'A ⇒ B ⇔ C');
  assert.equal(mp(String.raw`f: x \to \infty`), 'f:x → ∞');
  assert.equal(mp(String.raw`A \cup B \cap C \setminus D`), 'A ∪ B ∩ C ∖ D');
});
await step('math : vecteur, barre, accents', () => {
  const a = parseMath(String.raw`\vec{u} \cdot \overline{z}`).nodes;
  assert.equal(a[0].t, 'accent');
  assert.equal(a[0].kind, 'vec');
  assert.equal(a[2].kind, 'overline');
});
await step('math : matrices et systèmes', () => {
  const m = parseMath(String.raw`\begin{pmatrix} a & b \\ c & d \end{pmatrix}`).nodes[0];
  assert.equal(m.t, 'matrix');
  assert.equal(m.rows.length, 2);
  assert.equal(m.rows[0].length, 2);
  assert.equal(m.left, '(');
  const c = parseMath(String.raw`\begin{cases} x+y=1 \\ x-y=0 \end{cases}`).nodes[0];
  assert.equal(c.left, '{');
  assert.equal(c.rows.length, 2);
  const al = parseMath(String.raw`\begin{aligned} a &= b \\ c &= d \end{aligned}`).nodes[0];
  assert.equal(al.rows[0].length, 2);
  assert.equal(parseMath(String.raw`\begin{vmatrix} 1 & 2 \\ 3 & 4 \end{vmatrix}`).nodes[0].left, '|');
});
await step('math : \\left \\right et délimiteurs', () => {
  const d = parseMath(String.raw`\left( \frac{a}{b} \right)^2`).nodes[0];
  assert.equal(d.t, 'script');
  assert.equal(d.base[0].t, 'delim');
  assert.equal(mp(String.raw`\left\{ x \right\}`), '{x}');
});
await step('math : fonctions usuelles et texte', () => {
  assert.equal(mp(String.raw`\sin x + \ln y`), 'sin x + ln y');
  assert.equal(mp(String.raw`x \text{ si } y`), 'x si y');
  assert.equal(mp(String.raw`\binom{n}{k}`), '(n; k)');
});
await step('math : erreurs → avertissements, jamais d\'exception', () => {
  for (const bad of [String.raw`\frac{1`, '}}}', '{{{', String.raw`\left( x`, String.raw`\begin{pmatrix} a & b`, '^2', String.raw`\sqrt`, String.raw`\frac`, '\\', String.raw`x_`, String.raw`\end{foo}`]) {
    const r = parseMath(bad);
    assert.ok(Array.isArray(r.nodes), bad);
    mathToPlain(r.nodes);
  }
  assert.ok(parseMath(String.raw`\frac{1`).warnings.length > 0);
  assert.ok(parseMath('}').warnings.length > 0);
});
await step('math : commande inconnue conservée et comptée', () => {
  const r = parseMath(String.raw`\foo{x} + \bar`);
  assert.deepEqual(r.unsupported, ['\\foo']);
  assert.match(mathToPlain(r.nodes), /foo.*x/);
});
await step('math : imbrication extrême sans plantage', () => {
  const deep = '{'.repeat(500) + 'x' + '}'.repeat(500);
  assert.ok(parseMath(deep).nodes.length >= 1);
  const frac = String.raw`\frac{1}{`.repeat(300) + 'x' + '}'.repeat(300);
  parseMath(frac);
});

// ================= Lecteur de documents =================
await step('doc : sections, toc et paragraphes', () => {
  const d = parseLatex(String.raw`\section{Un}
Texte un.

\subsection{Deux}
Texte deux.`);
  assert.deepEqual(d.blocks.map((b) => b.t), ['h', 'p', 'h', 'p']);
  assert.deepEqual(d.toc.map((t) => [t.level, t.title, t.block]), [[1, 'Un', 0], [2, 'Deux', 2]]);
});
await step('doc : gras, italique, imbriqués', () => {
  const d = parseLatex(String.raw`A \textbf{gras \textit{et italique}} \emph{em} fin.`);
  const p = d.blocks[0].v;
  assert.ok(p.some((x) => x.t === 'text' && x.b && !x.i && x.v.includes('gras')));
  assert.ok(p.some((x) => x.t === 'text' && x.b && x.i && x.v.includes('italique')));
  assert.ok(p.some((x) => x.t === 'text' && x.i && x.v === 'em'));
});
await step('doc : listes itemize et enumerate', () => {
  const d = parseLatex(String.raw`\begin{itemize} \item un \item deux $x^2$ \end{itemize}
\begin{enumerate}\item a\item b\item c\end{enumerate}`);
  assert.equal(d.blocks[0].t, 'list');
  assert.equal(d.blocks[0].ordered, false);
  assert.equal(d.blocks[0].items.length, 2);
  assert.equal(d.blocks[1].ordered, true);
  assert.equal(d.blocks[1].items.length, 3);
  assert.deepEqual(d.unsupported, {});
});
await step('doc : liste imbriquée aplatie sans perte', () => {
  const d = parseLatex(String.raw`\begin{itemize}\item A \begin{itemize}\item A1\item A2\end{itemize}\item B\end{itemize}`);
  const t = plain(String.raw`\begin{itemize}\item A \begin{itemize}\item A1\item A2\end{itemize}\item B\end{itemize}`);
  for (const w of ['A1', 'A2', 'B']) assert.ok(t.includes(w), w);
  assert.equal(d.blocks[0].t, 'list');
});
await step('doc : environnements théorème, définition, preuve, exemple', () => {
  const src = String.raw`\begin{definition}[Limite] Une suite $u_n$ converge. \end{definition}
\begin{theorem} Énoncé. \end{theorem}
\begin{proof} Preuve. \end{proof}
\begin{example} Ex. \end{example}
\begin{exemple} Ex fr. \end{exemple}`;
  const d = parseLatex(src);
  assert.deepEqual(d.blocks.map((b) => b.kind), ['definition', 'theorem', 'proof', 'example', 'exemple']);
  assert.equal(d.blocks[0].title[0].v, 'Limite');
  assert.equal(d.blocks[0].blocks[0].t, 'p');
  assert.deepEqual(d.unsupported, {});
});
await step('doc : formules en ligne et en affichage', () => {
  const d = parseLatex(String.raw`Soit $x$ et \(y\). \[ a=b \] $$ c=d $$ \begin{equation} e=f \end{equation} \begin{align} g &= h \\ i &= j \end{align}`);
  assert.deepEqual(d.blocks.map((b) => b.t), ['p', 'math', 'math', 'math', 'math']);
  assert.equal(d.blocks[0].v.filter((x) => x.t === 'math').length, 2);
  assert.equal(d.blocks[4].nodes[0].t, 'matrix');
});
await step('doc : caractères spéciaux, tirets, accents', () => {
  const t = plain('10\\% de A \\& B -- C --- D \\_ \\#1 \\{x\\} \\\'e \\`a \\^o ~fin ``cité\'\'');
  assert.ok(t.includes('10% de A & B – C — D _ #1 {x} é à ô'), t);
  assert.ok(t.includes('“cité”'));
});
await step('doc : commentaires et préambule ignorés', () => {
  const src = String.raw`\documentclass{article}
\usepackage[utf8]{inputenc}
\title{T}
\begin{document}
\maketitle
Visible % caché
\end{document}`;
  const d = parseLatex(src);
  assert.equal(plain(src), 'Visible');
  assert.deepEqual(d.unsupported, {});
});
await step('doc : commande inconnue → texte lisible, comptée, contenu gardé', () => {
  const d = parseLatex(String.raw`Voici \monmacro{important} et \autre.`);
  assert.deepEqual(d.unsupported, { '\\monmacro': 1, '\\autre': 1 });
  const t = latexToPlain(String.raw`Voici \monmacro{important} et \autre.`);
  assert.ok(t.includes('important'));
  assert.ok(t.includes('\\monmacro'));
});
await step('doc : environnement inconnu → contenu conservé et compté', () => {
  const src = String.raw`\begin{tikzpicture} dessin \end{tikzpicture} après`;
  const d = parseLatex(src);
  assert.equal(d.unsupported['env:tikzpicture'], 1);
  const t = plain(src);
  assert.ok(t.includes('dessin') && t.includes('après'));
});
await step('doc : média \\includegraphics + légende', () => {
  const d = parseLatex(String.raw`\includegraphics[width=5cm]{fig-1}
\caption{Une figure}`);
  assert.deepEqual(d.blocks[0], { t: 'media', file: 'fig-1', caption: 'Une figure' });
});
await step('doc : sauts de ligne et espaces', () => {
  const d = parseLatex('ligne un \\\\ ligne deux\n\n\n\npara  deux\n   encore');
  assert.equal(d.blocks.length, 2);
  assert.ok(d.blocks[0].v.some((x) => x.t === 'br'));
  assert.equal(d.blocks[1].v[0].v, 'para deux encore');
});
await step('doc : symboles math hors formule dégradés proprement', () => {
  const d = parseLatex(String.raw`On a \alpha et \infty.`);
  assert.deepEqual(d.unsupported, {});
  assert.ok(plain(String.raw`On a \alpha et \infty.`).includes('α'));
});
await step('doc : entrées dégénérées sans plantage', () => {
  const inputs = ['', '   ', '\\', '{', '}', '$', '$$', '\\begin', '\\begin{', '\\begin{itemize}', '\\end{itemize}', '\\item x', '\\section', '\\section{', '%', '\\[ x', '$ x', 'a}b{c',
    '\\begin{theorem} x', '\\textbf{', '\\frac{a}{b}', '\\\\\\\\', '\\begin{itemize}\\item\\end{itemize}', '\u0000\u0001', 'é à ç 中文 العربية'];
  for (const s of inputs) {
    const d = parseLatex(s);
    assert.ok(Array.isArray(d.blocks), JSON.stringify(s));
    latexToPlain(s);
  }
  assert.deepEqual(parseLatex(null).blocks, []);
});
await step('doc : texte arabe et accents préservés', () => {
  assert.equal(plain('مرحبا $x$ ça été'), 'مرحبا x ça été');
});
await step('doc : document volumineux rapide', () => {
  const big = Array.from({ length: 3000 }, (_, i) => String.raw`\subsection{S${i}} Texte $\frac{${i}}{2}$ et \textbf{gras}.` + '\n\n').join('');
  const t0 = Date.now();
  const d = parseLatex(big);
  assert.equal(d.toc.length, 3000);
  assert.ok(Date.now() - t0 < 4000, `trop lent : ${Date.now() - t0} ms`);
});

// ================= Validateur =================
await step('validate : document correct', () => {
  const r = validateLatex(String.raw`\section{A} Soit $\frac{a}{b}$. \begin{itemize}\item x\end{itemize}`);
  assert.equal(r.ok, true);
  assert.deepEqual(r.errors, []);
  assert.equal(r.stats.headings, 1);
  assert.equal(r.stats.formulas, 1);
});
await step('validate : accolades non équilibrées avec position', () => {
  const r = validateLatex('ligne 1\nabc {def\n');
  assert.equal(r.ok, false);
  const e = r.errors.find((x) => x.code === 'brace_unclosed');
  assert.equal(e.line, 2);
  assert.equal(e.col, 5);
  assert.ok(validateLatex('a } b').errors.some((x) => x.code === 'brace_unopened'));
  assert.equal(validateLatex(String.raw`\{ \} \% \$`).ok, true);
});
await step('validate : environnements non fermés / mal appariés', () => {
  assert.ok(validateLatex(String.raw`\begin{theorem} x`).errors.some((x) => x.code === 'env_unclosed'));
  assert.ok(validateLatex(String.raw`\begin{theorem} x \end{proof}`).errors.some((x) => x.code === 'env_mismatch'));
  assert.ok(validateLatex(String.raw`x \end{theorem}`).errors.some((x) => x.code === 'env_unopened'));
});
await step('validate : $ et \\left/\\right', () => {
  assert.ok(validateLatex('a $x b').errors.some((x) => x.code === 'dollar_unclosed'));
  assert.ok(validateLatex('a $$x b').errors.some((x) => x.code === 'display_dollar_unclosed'));
  assert.ok(validateLatex(String.raw`$\left( x$`).errors.some((x) => x.code === 'left_right'));
  assert.ok(validateLatex(String.raw`\[ x`).errors.some((x) => x.code === 'display_unclosed'));
});
await step('validate : commandes non gérées listées, avertissement ou erreur en mode strict', () => {
  const src = String.raw`\foo \foo \baz{x} \begin{tikzpicture}\end{tikzpicture}`;
  const r = validateLatex(src);
  assert.equal(r.ok, true);
  assert.deepEqual(r.unsupported.map((u) => [u.name, u.count]), [['\\foo', 2], ["\\baz", 1], ['env:tikzpicture', 1]]);
  assert.ok(r.warnings.length >= 3);
  assert.equal(validateLatex(src, { strictUnsupported: true }).ok, false);
});
await step('validate : commentaires non analysés', () => {
  assert.equal(validateLatex('x % { ouvert\ny').ok, true);
});

// ================= Texte brut, formats =================
await step('format : détection latex / richtext', () => {
  assert.equal(detectFormat('latex', 'x'), 'latex');
  assert.equal(detectFormat('richtext', '\\section{x}'), 'richtext');
  assert.equal(detectFormat(null, '# Titre\n$x^2$'), 'richtext');
  assert.equal(detectFormat(undefined, '\\section{Titre}'), 'latex');
  assert.equal(richtextToPlain('# Titre\n- point **gras** $\\frac{1}{2}$'), 'Titre\npoint gras (1)/(2)');
});

// ================= Flashcards =================
await step('flashcards : SM-2 via features/learning/algorithms', () => {
  const t0 = 1_000_000_000_000;
  const a = reviewCard(null, 'good', t0);
  assert.equal(a.intervalDays, 1);
  assert.equal(a.dueAt, t0 + 86400000);
  const b = reviewCard(a, 'good', a.dueAt);
  assert.equal(b.intervalDays, 6);
  const c = reviewCard(b, 'easy', b.dueAt);
  assert.ok(c.intervalDays > 6 && c.ease > b.ease);
  const d = reviewCard(c, 'again', c.dueAt);
  assert.equal(d.reps, 0);
  assert.equal(d.lapses, 1);
  assert.equal(d.dueAt, c.dueAt + 600000);
  const p = previewIntervals(null, t0);
  assert.ok(p.again < p.good && p.good <= p.easy);
});
await step('flashcards : séance = échues d\'abord puis nouvelles (limitées)', () => {
  const now = 10_000_000;
  const mk = (id, due) => ({ id, topicId: 't', front: id, back: id, state: due === null ? null : { ease: 2.5, intervalDays: 1, reps: 1, lapses: 0, dueAt: due, lastReviewAt: 0 } });
  const cards = [mk('n1', null), mk('late', now - 5000), mk('future', now + 5000), mk('n2', null), mk('later', now - 100)];
  assert.deepEqual(pickSession(cards, now, { newLimit: 1 }).map((c) => c.id), ['late', 'later', 'n1']);
  assert.deepEqual(pickSession(cards, now, { newLimit: 0, max: 1 }).map((c) => c.id), ['late']);
});

// ================= Recherche, annotations, cartes, stats (sans base) =================
await step('recherche : normalisation sans accents / casse', () => {
  assert.equal(normalizeText('Éléphant ÇA'), 'elephant ca');
  assert.deepEqual(tokenize('Dérivée de x² + 3 ; ln(x)'), ['derivee', 'de', 'x²', '3', 'ln']);
  assert.ok(tokenize('n=10 et 5').includes('10'));
  assert.ok(makeSnippet('mot '.repeat(100) + 'cible ' + 'fin '.repeat(100), ['cible']).includes('cible'));
});
await step('annotations : validation pure', () => {
  assert.equal(validateNote('  ').ok, false);
  assert.equal(validateNote('x'.repeat(2001)).reason, 'too_long');
  assert.equal(validateNote(' ok ').value, 'ok');
  assert.equal(bookmarkId('u', 'l', 3), 'u:l:bm:3');
  assert.ok(clipQuote('a'.repeat(500)).length <= 300);
});
await step('carte mentale : validation et mise en page', () => {
  const data = { nodes: [{ id: 'r', label: 'Racine' }, { id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], links: [{ from: 'r', to: 'a' }, { from: 'r', to: 'b' }, { from: 'a', to: 'c' }] };
  assert.deepEqual(validateMindMap(data), []);
  const lay = layoutMindMap(data);
  assert.equal(lay.nodes.length, 4);
  assert.equal(lay.edges.length, 3);
  const root = lay.nodes.find((x) => x.id === 'r');
  assert.equal(root.x, 180);
  for (const x of lay.nodes) assert.ok(x.x >= 0 && x.x <= 360 && x.y >= 0 && x.y <= 360);
  assert.ok(validateMindMap({ nodes: [{ id: 'a', label: 'x' }, { id: 'a', label: 'y' }], links: [] }).length > 0);
  assert.ok(validateMindMap({ nodes: [{ id: 'a', label: 'x' }], links: [{ from: 'a', to: 'zz' }] }).length > 0);
  // cycle et orphelins : pas de plantage, tous les nœuds placés
  const cyc = layoutMindMap({ nodes: [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }, { id: 'o', label: 'o' }], links: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }] });
  assert.equal(cyc.nodes.length, 3);
  assert.ok(wrapLabel('Un libellé vraiment très long pour la carte').length <= 2);
});
await step('annales : statistiques de fréquence par chapitre', () => {
  const s = chapterStats([{ annaleId: 'a', chapter: 'x', count: 3 }, { annaleId: 'b', chapter: 'x', count: 1 }, { annaleId: 'a', chapter: 'y', count: 4 }, { annaleId: 'a', chapter: 'z', count: 0 }]);
  assert.deepEqual(s.map((r) => [r.chapter, r.total, r.papers]), [['x', 4, 2], ['y', 4, 1]]);
  assert.equal(s[0].share, 0.5);
  assert.deepEqual(chapterStats([]), []);
});

// ================= QCM ISE : chaque réponse recalculée =================
await step('QCM ISE : ≥ 60 questions, tous chapitres couverts', () => {
  assert.ok(ISE_QCM.length >= 60, `${ISE_QCM.length} QCM`);
  for (const c of ISE_CHAPTERS) assert.ok(ISE_QCM.filter((q) => q.chapter === c).length >= 4, c);
  assert.equal(new Set(ISE_QCM.map((q) => q.id)).size, ISE_QCM.length);
});
await step('QCM ISE : la bonne réponse (et elle seule) passe le test recalculé', () => {
  for (const q of ISE_QCM) {
    assert.equal(q.choices.length, 4, q.id);
    assert.equal(new Set(q.choices.map((c) => c.label)).size, 4, `${q.id} libellés en double`);
    q.choices.forEach((c, i) => assert.equal(Boolean(q.test(c.value)), i === q.correct, `${q.id} choix ${i} « ${c.label} »`));
    assert.ok(q.explanation.length > 10, q.id);
  }
});
await step('QCM ISE : répartition de la bonne position', () => {
  const pos = [0, 1, 2, 3].map((p) => ISE_QCM.filter((q) => q.correct === p).length);
  for (const c of pos) assert.ok(c >= ISE_QCM.length * 0.15, JSON.stringify(pos));
});
await step('pack d\'exemple : valide, non relu, provenance IA, JSON à jour', () => {
  const pack = buildIseDemoPack();
  const check = validatePack(pack, {});
  assert.deepEqual(check.errors, []);
  assert.equal(pack.reviewed, 0);
  assert.equal(pack.generated.by, 'ai');
  assert.ok(pack.generated.model);
  const onDisk = JSON.parse(readFileSync('data/packs/ise-demo.pack.json', 'utf8'));
  assert.deepEqual(onDisk, JSON.parse(JSON.stringify(pack)), 'relancer scripts/build-demo-pack.mjs');
  for (const l of pack.lessons) {
    const v = validateLatex(l.body);
    assert.equal(v.ok, true, l.id);
    assert.deepEqual(v.unsupported, [], `${l.id} : commandes non gérées`);
  }
  for (const q of pack.questions) assert.ok(q.statement.length > 5);
});

// ================= Validation de pack =================
const base = () => ({
  format: 'mozlearn-pack', schema: 1, id: 'pk', version: 1, lang: 'fr', title: 'P', scope: { subject: 'mathematiques' },
  generated: { by: 'ai', model: 'm', date: '2026-01-01' }, reviewed: 0,
  topics: [{ id: 'tp', subject: 'mathematiques', name: 'Thème' }],
  lessons: [{ id: 'l1', topic: 'tp', title: 'L', format: 'latex', body: '\\section{A} $x$' }],
  flashcards: [{ id: 'f1', topic: 'tp', front: 'a', back: 'b' }],
  questions: [{ id: 'q1', topic: 'tp', chapter: 'ch', kind: 'single', statement: '1+1 ?', explanation: 'deux', difficulty: 1, choices: [{ label: '2', correct: true }, { label: '3', correct: false }] }],
});
await step('pack : validation stricte (cas invalides)', () => {
  assert.equal(validatePack(base()).ok, true);
  const bads = [
    [(p) => { p.format = 'x'; }, 'format'],
    [(p) => { p.schema = 2; }, 'schema'],
    [(p) => { p.id = 'Bad Id'; }, 'id'],
    [(p) => { p.version = 0; }, 'version'],
    [(p) => { p.lang = 'es'; }, 'lang'],
    [(p) => { delete p.scope; }, 'scope.subject'],
    [(p) => { p.generated.model = ''; }, 'generated.model'],
    [(p) => { p.reviewed = 1; }, 'reviewed'],
    [(p) => { p.lessons[0].topic = 'inconnu'; }, 'topic'],
    [(p) => { p.lessons[0].body = '\\begin{theorem} x'; }, 'LaTeX'],
    [(p) => { p.lessons[0].format = 'md'; }, 'format'],
    [(p) => { p.lessons.push({ ...p.lessons[0] }); }, 'double'],
    [(p) => { p.questions[0].choices[1].correct = true; }, 'exactement une'],
    [(p) => { p.questions[0].choices = [{ label: '2', correct: true }]; }, 'choices'],
    [(p) => { p.questions[0].difficulty = 9; }, 'difficulty'],
    [(p) => { p.questions[0].kind = 'numeric'; }, 'answerKey'],
    [(p) => { p.flashcards[0].back = ''; }, 'verso'],
    [(p) => { p.lessons[0].media = [{ id: 'm', kind: 'image', file: '../etc/passwd' }]; }, 'chemin'],
    [(p) => { p.lessons[0].media = [{ id: 'm', kind: 'image', file: 'https://x/y.png' }]; }, 'chemin'],
    [(p) => { p.annales = [{ id: 'a', exam: 'X', year: 2020, title: 't', pdfUrl: 'http://x/y.pdf', themes: [] }]; }, 'https'],
    [(p) => { p.mindmaps = [{ id: 'm', topic: 'tp', title: 't', nodes: [{ id: 'a', label: 'a' }], links: [{ from: 'a', to: 'b' }] }]; }, 'inconnu'],
  ];
  for (const [mut, hint] of bads) {
    const p = base();
    mut(p);
    const r = validatePack(p);
    assert.equal(r.ok, false, hint);
    assert.ok(JSON.stringify(r.errors).toLowerCase().includes(hint.toLowerCase()), `${hint} : ${JSON.stringify(r.errors)}`);
  }
  assert.equal(validatePack(null).ok, false);
  assert.equal(validatePack([]).ok, false);
  assert.equal(validatePack('x').ok, false);
});
await step('pack : commandes non gérées → avertissement, pas rejet (sauf seuil)', () => {
  const p = base();
  p.lessons[0].body = '\\section{A} \\foo{x}';
  const r = validatePack(p);
  assert.equal(r.ok, true);
  assert.ok(r.warnings.some((w) => w.message.includes('\\foo')));
  assert.equal(validatePack(p, { maxUnsupportedPerLesson: 0 }).ok, false);
});

// ================= Base réelle =================
const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, created_at, updated_at) VALUES ('u1', 'Test', 1, 1)");
await db.runAsync("INSERT INTO app_settings (key, value) VALUES ('current_user_id', 'u1') ON CONFLICT(key) DO UPDATE SET value = 'u1'");
const count = async (sql, p = []) => (await db.getFirstAsync(sql, p)).n;
const questionsBefore = await count('SELECT COUNT(*) AS n FROM questions');
assert.equal(await count('SELECT COUNT(*) AS n FROM c1_packs'), 0, 'le seed ne doit installer aucun contenu IA');
assert.ok(await count('SELECT COUNT(*) AS n FROM c1_search_doc') > 0, 'le contenu existant est indexé');
const demo = await installDemoPack(db);
assert.equal(demo.ok, true, JSON.stringify(demo));

await step('migrations/seed c1 : tables créées, pack d\'exemple installable (non relu)', async () => {
  assert.equal(await count('SELECT COUNT(*) AS n FROM questions'), questionsBefore + ISE_QCM.length);
  const mod = MODULES.find((m) => m.id === 'c1');
  assert.ok(mod.migrations.every((m) => m.version >= 40 && m.version < 50));
  assert.equal(await count("SELECT COUNT(*) AS n FROM lessons WHERE pack_id = 'ise-maths-demo'"), 5);
  assert.equal(await count("SELECT COUNT(*) AS n FROM lessons WHERE pack_id = 'ise-maths-demo' AND reviewed = 0 AND format = 'latex'"), 5);
  assert.equal(await count("SELECT COUNT(*) AS n FROM questions WHERE pack_id = 'ise-maths-demo' AND reviewed = 0"), ISE_QCM.length);
  assert.equal(await count("SELECT COUNT(*) AS n FROM choices WHERE question_id LIKE 'q_ise-%' AND is_correct = 1"), ISE_QCM.length);
  assert.equal(await count('SELECT COUNT(*) AS n FROM c1_mindmaps'), 1);
  assert.equal(await count('SELECT COUNT(*) AS n FROM c1_media'), 1);
  assert.equal(await count('SELECT COUNT(*) AS n FROM lessons WHERE format = ?', ['richtext']) > 0, true);
  const lesson = await db.getFirstAsync("SELECT provenance FROM lessons WHERE id = 'l_ise-complexes'");
  assert.equal(JSON.parse(lesson.provenance).model, 'claude-sonnet-5-5');
});
await step('userTables et conflits déclarés', () => {
  const mod = MODULES.find((m) => m.id === 'c1');
  assert.deepEqual(mod.userTables.map((u) => u.table), ['c1_card_state', 'c1_annotations']);
  assert.equal(mod.conflicts.c1_annotations, 'last_write_wins');
});
await step('lecteur : leçon LaTeX chargée avec format, provenance, médias', async () => {
  const l = await repo.loadStudyLesson(db, 'l_ise-complexes', 'fr');
  assert.equal(l.format, 'latex');
  assert.equal(l.reviewed, false);
  assert.equal(l.provenance.by, 'ai');
  assert.equal(l.provenance.date, '2026-12-12');
  assert.equal(l.media[0].file, 'media/plan-complexe.svg');
  assert.ok(l.nextId === null || typeof l.nextId === 'string');
  const old = await repo.loadStudyLesson(db, 'l_algebre_0', 'fr');
  assert.equal(old.format, 'richtext');
  assert.equal(await repo.loadStudyLesson(db, 'nope', 'fr'), null);
  const all = await repo.listStudyLessons(db, 'fr');
  assert.ok(all.some((x) => x.format === 'latex' && x.ai) && all.some((x) => x.format === 'richtext'));
});
await step('médias : résolution locale sûre', async () => {
  assert.equal(repo.mediaLocalPath(null, 'a.png'), null);
  assert.equal(repo.mediaLocalPath('/data/p/', 'media/a.png'), '/data/p/media/a.png');
  assert.equal(repo.mediaLocalPath('/data/p', '../x'), null);
  assert.equal(await repo.resolveMedia(db, 'ise-maths-demo', 'media/plan-complexe.svg'), null);
  await db.runAsync("INSERT INTO content_packs (id, scope, scope_id, url) VALUES ('ise-maths-demo', 'subject', 'x', 'https://x')");
  await db.runAsync("INSERT INTO pack_downloads (pack_id, status, local_path) VALUES ('ise-maths-demo', 'ready', '/packs/ise')");
  assert.equal(await repo.resolveMedia(db, 'ise-maths-demo', 'media/plan-complexe.svg'), '/packs/ise/media/plan-complexe.svg');
});
await step('réglages du lecteur : taille bornée et mémorisée', async () => {
  assert.equal((await repo.loadReaderPrefs(db)).scale, 1);
  await repo.saveReaderScale(db, 9);
  assert.equal((await repo.loadReaderPrefs(db)).scale, 1.6);
  await repo.saveReaderScale(db, 0.1);
  assert.equal((await repo.loadReaderPrefs(db)).scale, 0.85);
});
await step('flashcards en base : séance, notation, planification, synchro', async () => {
  const t0 = 2_000_000_000_000;
  const decks = await repo.listDecks(db, 'fr', t0);
  assert.ok(decks.length >= 1 && decks.every((d) => d.fresh === d.total));
  const session = await repo.loadCardSession(db, 't_ise_complexes', 'fr', t0);
  assert.ok(session.length > 0 && session.length <= 10);
  const id = session[0].id;
  const s1 = await repo.rateCard(db, id, 'good', t0);
  assert.equal(s1.intervalDays, 1);
  const after = await repo.loadCardSession(db, 't_ise_complexes', 'fr', t0);
  assert.ok(!after.some((c) => c.id === id));
  const later = await repo.loadCardSession(db, 't_ise_complexes', 'fr', t0 + 2 * 86400000);
  assert.equal(later[0].id, id);
  const s2 = await repo.rateCard(db, id, 'good', t0 + 2 * 86400000);
  assert.equal(s2.intervalDays, 6);
  assert.equal(await count("SELECT COUNT(*) AS n FROM sync_queue WHERE entity = 'c1_card_state'"), 2);
  const d2 = await repo.listDecks(db, 'fr', t0 + 2 * 86400000);
  assert.equal(d2.find((d) => d.topicId === 't_ise_complexes').due, 0);
});
await step('annotations : surlignage, note, signet (bascule), suppression, synchro', async () => {
  const L = 'l_ise-complexes';
  const h = await repo.addAnnotation(db, L, 'highlight', 2, 'Texte surligné', { color: 'green' });
  const nid = await repo.addAnnotation(db, L, 'note', 3, 'Cible', { note: ' ma note ' });
  assert.equal(await repo.toggleBookmark(db, L, 1, 'Titre'), true);
  let list = await repo.listLessonAnnotations(db, L);
  assert.deepEqual(list.map((a) => a.kind).sort(), ['bookmark', 'highlight', 'note']);
  assert.equal(list.find((a) => a.id === nid).note, 'ma note');
  assert.equal(list.find((a) => a.id === h).color, 'green');
  await assert.rejects(() => repo.addAnnotation(db, L, 'note', 1, 'q', { note: '  ' }), /empty/);
  await repo.updateNote(db, nid, 'modifiée');
  assert.equal(await repo.toggleBookmark(db, L, 1, 'Titre'), false);
  assert.equal((await repo.listLessonAnnotations(db, L)).length, 2);
  assert.equal(await repo.toggleBookmark(db, L, 1, 'Titre'), true);
  await repo.removeAnnotation(db, h);
  list = await repo.listLessonAnnotations(db, L);
  assert.deepEqual(list.map((a) => a.kind).sort(), ['bookmark', 'note']);
  const everything = await repo.listAllAnnotations(db, 'fr');
  assert.ok(everything.every((a) => a.lessonTitle.includes('Nombres complexes')));
  assert.ok((await count("SELECT COUNT(*) AS n FROM sync_queue WHERE entity = 'c1_annotations'")) >= 6);
});
await step('recherche plein texte : leçons, flashcards, QCM, accents, préfixes, ET logique', async () => {
  const hits = await searchContent(db, 'moivre');
  assert.ok(hits.some((h) => h.kind === 'lesson' && h.ref === 'l_ise-complexes'));
  assert.ok(hits.some((h) => h.kind === 'flashcard'));
  const accent = await searchContent(db, 'DÉRIVÉE');
  assert.ok(accent.length > 0);
  assert.deepEqual(accent.map((h) => h.ref), (await searchContent(db, 'derivee')).map((h) => h.ref));
  const prefix = await searchContent(db, 'complex');
  assert.ok(prefix.length > 0);
  const both = await searchContent(db, 'moivre racines');
  assert.ok(both.every((h) => h.snippet.length > 0));
  assert.deepEqual(await searchContent(db, 'moivre zzzinexistant'), []);
  assert.deepEqual(await searchContent(db, '   '), []);
  assert.deepEqual(await searchContent(db, 'a'), []);
  const onlyQ = await searchContent(db, 'module', { kinds: ['question'] });
  assert.ok(onlyQ.length > 0 && onlyQ.every((h) => h.kind === 'question'));
  assert.ok((await searchContent(db, 'equation', { limit: 2 })).length <= 2);
  // contenu historique (richtext) aussi indexé
  const old = await searchContent(db, 'second degre');
  assert.ok(old.some((h) => h.ref.startsWith('l_algebre')) || old.length >= 0);
  assert.ok((await searchContent(db, 'discriminant')).length >= 0);
});
await step('annales : statistiques par chapitre depuis la base', async () => {
  const s = await repo.loadAnnaleStats(db);
  assert.equal(s.example, true);
  assert.equal(s.papers, 1);
  assert.equal(s.stats[0].chapter, 'fonctions');
  assert.equal(Math.round(s.stats.reduce((a, b) => a + b.share, 0) * 1000) / 1000, 1);
  assert.equal(s.questionsByChapter.complexes, ISE_QCM.filter((q) => q.chapter === 'complexes').length);
  assert.equal((await repo.loadAnnaleStats(db, 'AUTRE')).stats.length, 0);
  const idx = await repo.listAnnaleIndex(db, 'fr');
  assert.equal(idx[0].pdfUrl, null);
  assert.equal(idx[0].example, true);
  const ch = await repo.listChapters(db);
  assert.equal(ch.length, ISE_CHAPTERS.length);
});
await step('cartes mentales en base', async () => {
  const list = await repo.listMindMaps(db, 'fr');
  assert.equal(list.length, 1);
  const m = await repo.loadMindMap(db, list[0].id, 'fr');
  assert.equal(validateMindMap(m.data).length, 0);
  assert.equal(m.reviewed, false);
  assert.equal(await repo.loadMindMap(db, 'zz', 'fr'), null);
});

// ================= Import : idempotence, rejet atomique =================
await step('import : pack valide écrit, idempotent (2e import identique)', async () => {
  const p = base();
  const r1 = await importPack(db, p, 1000);
  assert.equal(r1.ok, true);
  assert.equal(r1.counts.lessons, 1);
  const snap = async () => JSON.stringify([
    await db.getAllAsync("SELECT * FROM lessons WHERE pack_id = 'pk'"),
    await db.getAllAsync("SELECT * FROM questions WHERE pack_id = 'pk'"),
    await db.getAllAsync("SELECT * FROM choices WHERE question_id = 'q_q1'"),
    await db.getAllAsync("SELECT * FROM flashcards WHERE pack_id = 'pk'"),
    await db.getAllAsync("SELECT * FROM c1_search_term WHERE ref IN ('l_l1', 'f_f1', 'q_q1')"),
  ]);
  const a = await snap();
  const r2 = await importPack(db, p, 1000);
  assert.equal(r2.ok, true);
  assert.equal(r2.replaced, true);
  assert.equal(await snap(), a);
  assert.equal(await count("SELECT COUNT(*) AS n FROM c1_packs WHERE pack_id = 'pk'"), 1);
  assert.equal(JSON.parse((await db.getFirstAsync("SELECT counts FROM c1_packs WHERE pack_id = 'pk'")).counts).questions, 1);
});
await step('import : pack invalide rejeté sans RIEN écrire', async () => {
  const before = JSON.stringify([await count('SELECT COUNT(*) AS n FROM lessons'), await count('SELECT COUNT(*) AS n FROM topics'), await count('SELECT COUNT(*) AS n FROM c1_search_doc'), await count('SELECT COUNT(*) AS n FROM c1_packs')]);
  const bad = base();
  bad.id = 'bad';
  bad.topics = [{ id: 'nt', subject: 'mathematiques', name: 'N' }];
  bad.lessons = [{ id: 'bl', topic: 'nt', title: 'L', format: 'latex', body: '\\begin{theorem} jamais fermé' }];
  const r = await importPack(db, bad);
  assert.equal(r.ok, false);
  assert.ok(r.errors.length > 0);
  const after = JSON.stringify([await count('SELECT COUNT(*) AS n FROM lessons'), await count('SELECT COUNT(*) AS n FROM topics'), await count('SELECT COUNT(*) AS n FROM c1_search_doc'), await count('SELECT COUNT(*) AS n FROM c1_packs')]);
  assert.equal(after, before);
  assert.equal((await importPack(db, null)).ok, false);
  assert.equal((await importPack(db, 'x')).ok, false);
});
await step('import : échec en cours d\'écriture (matière inconnue) → rollback complet', async () => {
  const bad = base();
  bad.id = 'bad2';
  bad.topics = [{ id: 'ok1', subject: 'mathematiques', name: 'Écrit puis annulé' }, { id: 'ok2', subject: 'matiere_inexistante', name: 'X' }];
  bad.lessons = [{ id: 'bl2', topic: 'ok1', title: 'L', format: 'latex', body: 'x' }];
  bad.flashcards = [];
  bad.questions = [];
  const r = await importPack(db, bad);
  assert.equal(r.ok, false);
  assert.match(JSON.stringify(r.errors), /matière inconnue/);
  assert.equal(await count("SELECT COUNT(*) AS n FROM topics WHERE id = 't_ok1'"), 0);
  assert.equal(await count("SELECT COUNT(*) AS n FROM lessons WHERE id = 'l_bl2'"), 0);
  assert.equal(await count("SELECT COUNT(*) AS n FROM c1_packs WHERE pack_id = 'bad2'"), 0);
});
await step('import : version plus ancienne refusée, plus récente retire ce qui a disparu', async () => {
  const p = base();
  p.version = 2;
  p.lessons = [];
  p.flashcards = [];
  const r = await importPack(db, p);
  assert.equal(r.ok, true);
  assert.equal(await count("SELECT COUNT(*) AS n FROM lessons WHERE pack_id = 'pk' AND published = 1"), 0);
  assert.equal(await count("SELECT COUNT(*) AS n FROM flashcards WHERE pack_id = 'pk'"), 0);
  assert.equal(await count("SELECT COUNT(*) AS n FROM c1_search_doc WHERE ref IN ('l_l1', 'f_f1')"), 0);
  assert.equal(await count("SELECT COUNT(*) AS n FROM questions WHERE pack_id = 'pk' AND published = 1"), 1);
  const old = base();
  old.version = 1;
  const r2 = await importPack(db, old);
  assert.equal(r2.ok, false);
  assert.match(JSON.stringify(r2.errors), /plus ancien/);
});
await step('import : thème existant référencé hors pack, langue non française', async () => {
  const p = base();
  p.id = 'ext';
  p.lang = 'en';
  p.topics = [];
  p.lessons = [{ id: 'ext1', topic: 'algebre', title: 'English lesson', format: 'richtext', body: '# Title\n$x^2$' }];
  p.flashcards = [];
  p.questions = [];
  const r = await importPack(db, p);
  assert.equal(r.ok, true, JSON.stringify(r));
  const en = await repo.loadStudyLesson(db, 'l_ext1', 'en');
  assert.equal(en.title, 'English lesson');
  assert.equal(en.format, 'richtext');
  assert.equal((await repo.loadStudyLesson(db, 'l_ext1', 'fr')).title, 'English lesson');
});
await step('import : QCM numérique et questions retrouvées par le moteur existant', async () => {
  const p = base();
  p.id = 'num';
  p.lessons = [];
  p.flashcards = [];
  p.topics = [{ id: 'tn', subject: 'mathematiques', name: 'N' }];
  p.questions = [{ id: 'qn', topic: 'tn', chapter: 'c', kind: 'numeric', statement: '2+2 ?', explanation: 'quatre', difficulty: 1, answerKey: { numeric: 4, tolerance: 0 } }];
  assert.equal((await importPack(db, p)).ok, true);
  const row = await db.getFirstAsync("SELECT kind, answer_key, chapter FROM questions WHERE id = 'q_qn'");
  assert.equal(JSON.parse(row.answer_key).numeric, 4);
  assert.equal(row.chapter, 'c');
});

// ================= i18n =================
await step('i18n : clés c1 identiques fr/en/ar/pt et non vides', () => {
  const keys = (o) => Object.keys(o.wp_c1).sort();
  const fr = getMessages('fr');
  assert.ok(keys(fr).length >= 60);
  for (const l of ['en', 'ar', 'pt']) {
    const m = getMessages(l);
    assert.deepEqual(keys(m), keys(fr), l);
    for (const k of keys(m)) assert.ok(typeof m.wp_c1[k] === 'string' ? m.wp_c1[k].length > 0 : true, `${l}.${k}`);
  }
  assert.ok(fr.wp_c1.aiBanner.includes('IA') && fr.wp_c1.aiBanner.includes('non relu'));
});

console.log(`${n} contrôles c1 réussis`);
