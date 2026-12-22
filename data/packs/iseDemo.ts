// Pack d'EXEMPLE (ISE, mathématiques) : leçons LaTeX, flashcards, QCM, carte mentale, index d'annales fictif.
// ⚠ Généré par une IA, NON RELU (reviewed = 0). L'index d'annales est une démonstration, pas un vrai sujet.
import { ISE_CHAPTERS, ISE_CHAPTER_NAMES, ISE_QCM } from '../seed/qcmIse';
import type { Pack } from '../../features/study/pack';

const r = String.raw;
const GENERATED = { by: 'ai' as const, model: 'claude-sonnet-5-5', date: '2026-12-12' };

const LESSON_COMPLEXES = r`\section{Nombres complexes}
\subsection{Forme algébrique}
Tout nombre complexe s'écrit de façon unique $z = a + ib$ avec $a, b \in \mathbb{R}$ et $i^2 = -1$. On note $\mathrm{Re}(z) = a$ et $\mathrm{Im}(z) = b$.

\begin{definition}[Module et conjugué]
Le \textbf{module} de $z = a + ib$ est $|z| = \sqrt{a^2 + b^2}$. Son \textit{conjugué} est $\overline{z} = a - ib$, et $z\,\overline{z} = |z|^2$.
\end{definition}

\begin{example}
Pour $z = 3 + 4i$ : $|z| = \sqrt{9 + 16} = 5$ et $\dfrac{1}{z} = \dfrac{\overline{z}}{|z|^2} = \dfrac{3 - 4i}{25}$.
\end{example}

\subsection{Forme trigonométrique}
Si $z \neq 0$, il existe $\theta \in \mathbb{R}$ (un \emph{argument}) tel que
\[ z = |z|\,(\cos\theta + i\sin\theta) = |z|\,e^{i\theta}. \]
\includegraphics{fig-plan-complexe}
\caption{Le plan complexe : module et argument d'un point $M(z)$.}

\begin{theorem}[Formule de Moivre]
Pour tout $\theta \in \mathbb{R}$ et tout $n \in \mathbb{Z}$ :
\[ (\cos\theta + i\sin\theta)^n = \cos n\theta + i\sin n\theta. \]
\end{theorem}
\begin{proof}
Pour $n \geq 0$, par récurrence : $(\cos n\theta + i\sin n\theta)(\cos\theta + i\sin\theta) = \cos(n+1)\theta + i\sin(n+1)\theta$ d'après les formules d'addition.
\end{proof}

\begin{example}
$1 + i = \sqrt{2}\,e^{i\pi/4}$, donc $(1+i)^8 = (\sqrt{2})^8 e^{2i\pi} = 16$.
\end{example}

\subsection{Racines $n$-ièmes}
\begin{property}
Les solutions de $z^n = 1$ sont les $n$ nombres $\omega_k = e^{2ik\pi/n}$, $k \in \{0, 1, \dots, n-1\}$, et
\[ \sum_{k=0}^{n-1} \omega_k = 0 \quad (n \geq 2). \]
\end{property}
Pour $z^n = a$ avec $a = |a|e^{i\alpha}$ : $z_k = \sqrt[n]{|a|}\,e^{i(\alpha + 2k\pi)/n}$.
\begin{itemize}
\item Équation $z^2 + 2z + 5 = 0$ : $\Delta = -16$, donc $z = -1 \pm 2i$.
\item Les racines cubiques de l'unité forment un triangle équilatéral inscrit dans le cercle unité.
\end{itemize}
`;

const LESSON_LIMITES = r`\section{Limites, continuité, dérivation}
\subsection{Limites usuelles}
\begin{property}
\[ \lim_{x \to 0} \frac{\sin x}{x} = 1, \qquad \lim_{x \to 0} \frac{e^x - 1}{x} = 1, \qquad \lim_{x \to 0} \frac{1 - \cos x}{x^2} = \frac{1}{2}. \]
\end{property}
\textbf{Croissances comparées.} Pour $\alpha > 0$ : $\lim_{x \to +\infty} \dfrac{\ln x}{x^\alpha} = 0$ et $\lim_{x \to 0^+} x^\alpha \ln x = 0$.

\subsection{Continuité et valeurs intermédiaires}
\begin{theorem}[Valeurs intermédiaires]
Si $f$ est continue sur $[a, b]$ et si $k$ est compris entre $f(a)$ et $f(b)$, alors l'équation $f(x) = k$ possède au moins une solution dans $[a, b]$. Si de plus $f$ est strictement monotone, la solution est unique.
\end{theorem}
\begin{example}
$f(x) = x^3 + x - 1$ vérifie $f(0) = -1$, $f(1) = 1$ et $f' = 3x^2 + 1 > 0$ : l'équation $f(x) = 0$ a exactement une solution réelle.
\end{example}

\subsection{Dérivées}
\begin{itemize}
\item Produit : $(u v)' = u'v + uv'$.
\item Quotient : $\left(\dfrac{u}{v}\right)' = \dfrac{u'v - uv'}{v^2}$.
\end{itemize}
Pour une composée : $(f \circ g)' = (f' \circ g)\, g'$. Exemple : $(e^{2x}\cos x)' = e^{2x}(2\cos x - \sin x)$.
`;

const LESSON_INTEGRALES = r`\section{Calcul intégral}
\subsection{Intégration par parties}
\begin{theorem}
Si $u$ et $v$ sont de classe $C^1$ sur $[a, b]$ :
\[ \int_a^b u'(x)\,v(x)\,dx = \Big[ u(x)\,v(x) \Big]_a^b - \int_a^b u(x)\,v'(x)\,dx. \]
\end{theorem}
\begin{example}
Avec $u' = e^x$ et $v = x$ : $\displaystyle \int_0^1 x e^x\,dx = \big[ x e^x - e^x \big]_0^1 = 1$.
\end{example}

\subsection{Changement de variable}
Si $\varphi$ est de classe $C^1$ : $\displaystyle \int_{\varphi(a)}^{\varphi(b)} f(u)\,du = \int_a^b f(\varphi(x))\,\varphi'(x)\,dx$.

\begin{example}
$\displaystyle \int_0^1 \frac{2x}{1 + x^2}\,dx = \big[ \ln(1 + x^2) \big]_0^1 = \ln 2$ (avec $u = 1 + x^2$).
\end{example}

\subsection{Équations différentielles $y' = ay$}
\begin{theorem}
Les solutions de $y' = ay$ sont les fonctions $y(x) = Ce^{ax}$. Le problème de Cauchy
\[ \begin{cases} y' = ay \\ y(x_0) = y_0 \end{cases} \]
a pour unique solution $y(x) = y_0\,e^{a(x - x_0)}$.
\end{theorem}
\begin{remark}
Pour $y' = ay + b$ avec $a \neq 0$, on ajoute la solution constante $-\dfrac{b}{a}$ : $y = Ce^{ax} - \dfrac{b}{a}$.
\end{remark}
`;

const LESSON_GEOMETRIE = r`\section{Vecteurs, produit scalaire, plans}
\subsection{Produit scalaire}
Pour $\vec{u} = \begin{pmatrix} x \\ y \\ z \end{pmatrix}$ et $\vec{v} = \begin{pmatrix} x' \\ y' \\ z' \end{pmatrix}$ :
\[ \vec{u} \cdot \vec{v} = xx' + yy' + zz', \qquad \|\vec{u}\| = \sqrt{x^2 + y^2 + z^2}. \]
\begin{property}
$\vec{u} \perp \vec{v} \iff \vec{u} \cdot \vec{v} = 0$ et $\cos\theta = \dfrac{\vec{u} \cdot \vec{v}}{\|\vec{u}\|\,\|\vec{v}\|}$.
\end{property}

\subsection{Plans de l'espace}
Un plan de vecteur normal $\vec{n} = (a, b, c)$ a une équation $ax + by + cz + d = 0$. La distance d'un point $M(x_0, y_0, z_0)$ à ce plan est
\[ d(M, \mathcal{P}) = \frac{|a x_0 + b y_0 + c z_0 + d|}{\sqrt{a^2 + b^2 + c^2}}. \]
\begin{example}
Pour $M(2, 1, 0)$ et $x + 2y - 2z + 1 = 0$ : $d = \dfrac{5}{3}$.
\end{example}
`;

const LESSON_PROBAS = r`\section{Probabilités}
\subsection{Dénombrement}
Le nombre de façons de choisir $p$ éléments parmi $n$ est $\dbinom{n}{p} = \dfrac{n!}{p!\,(n-p)!}$ ; par exemple $\dbinom{10}{3} = 120$.

\subsection{Probabilités conditionnelles}
\begin{definition}
Si $P(B) > 0$ : $P(A \mid B) = \dfrac{P(A \cap B)}{P(B)}$.
\end{definition}
\begin{theorem}[Probabilités totales et Bayes]
Si $(B_1, \dots, B_n)$ est un système complet d'événements :
\[ P(A) = \sum_{i=1}^{n} P(B_i)\,P(A \mid B_i), \qquad P(B_j \mid A) = \frac{P(B_j)\,P(A \mid B_j)}{P(A)}. \]
\end{theorem}

\subsection{Variable aléatoire discrète}
\[ E(X) = \sum_i x_i\, p_i, \qquad V(X) = E(X^2) - E(X)^2. \]
Loi binomiale $\mathcal{B}(n, p)$ : $P(X = k) = \dbinom{n}{k} p^k (1-p)^{n-k}$, $E(X) = np$, $V(X) = np(1-p)$.
`;

const T = ISE_CHAPTERS.map((c) => `ise_${c}`);
const topicOf = (c: string) => `ise_${c}`;

export function buildIseDemoPack(): Pack {
  return {
    format: 'mozlearn-pack',
    schema: 1,
    id: 'ise-maths-demo',
    version: 1,
    lang: 'fr',
    title: '[Exemple] ISE — mathématiques (QCM IA non relu)',
    scope: { exam: 'ISE-CYCLE-LONG', subject: 'mathematiques' },
    generated: GENERATED,
    reviewed: 0,
    topics: ISE_CHAPTERS.map((c) => ({ id: topicOf(c), subject: 'mathematiques', name: `[Exemple] ISE — ${ISE_CHAPTER_NAMES[c]}`, summary: 'Contenu IA non relu.' })),
    lessons: [
      { id: 'ise-complexes', topic: topicOf('complexes'), title: '[Exemple] Nombres complexes', format: 'latex', body: LESSON_COMPLEXES, durationMin: 20, difficulty: 3,
        media: [{ id: 'fig-plan-complexe', kind: 'image', file: 'media/plan-complexe.svg', caption: 'Plan complexe' }], provenance: GENERATED },
      { id: 'ise-limites', topic: topicOf('fonctions'), title: '[Exemple] Limites, continuité, dérivation', format: 'latex', body: LESSON_LIMITES, durationMin: 15, difficulty: 3, provenance: GENERATED },
      { id: 'ise-integrales', topic: topicOf('integration'), title: '[Exemple] Calcul intégral et y′ = ay', format: 'latex', body: LESSON_INTEGRALES, durationMin: 20, difficulty: 3, provenance: GENERATED },
      { id: 'ise-geometrie', topic: topicOf('geometrie'), title: '[Exemple] Vecteurs, produit scalaire, plans', format: 'latex', body: LESSON_GEOMETRIE, durationMin: 12, difficulty: 2, provenance: GENERATED },
      { id: 'ise-probas', topic: topicOf('probabilites'), title: '[Exemple] Probabilités', format: 'latex', body: LESSON_PROBAS, durationMin: 15, difficulty: 3, provenance: GENERATED },
    ],
    flashcards: [
      ['cx-module', 'complexes', 'Module de $z = a + ib$ ?', r`$|z| = \sqrt{a^2 + b^2}$ et $z\overline{z} = |z|^2$`],
      ['cx-moivre', 'complexes', 'Formule de Moivre ?', r`$(\cos\theta + i\sin\theta)^n = \cos n\theta + i\sin n\theta$`],
      ['cx-euler', 'complexes', 'Que vaut $e^{i\\pi}$ ?', r`$-1$ (identité d'Euler : $e^{i\pi} + 1 = 0$)`],
      ['cx-racines', 'complexes', 'Racines $n$-ièmes de l\'unité ?', r`$e^{2ik\pi/n}$ pour $k = 0, \dots, n-1$ ; leur somme est nulle pour $n \geq 2$.`],
      ['fn-sinx', 'fonctions', r`$\lim_{x \to 0} \frac{\sin x}{x}$ ?`, r`$1$`],
      ['fn-tvi', 'fonctions', 'Énoncé du TVI ?', 'f continue sur [a, b] : f prend toute valeur comprise entre f(a) et f(b). Unicité si f strictement monotone.'],
      ['fn-quot', 'fonctions', 'Dérivée de $\\frac{u}{v}$ ?', r`$\frac{u'v - uv'}{v^2}$`],
      ['su-arith', 'suites', 'Somme des $n$ premiers termes d\'une suite arithmétique ?', r`$n \times \frac{\text{premier} + \text{dernier}}{2}$`],
      ['su-geo', 'suites', 'Somme $1 + q + \\dots + q^{n}$ ($q \\neq 1$) ?', r`$\frac{1 - q^{n+1}}{1 - q}$`],
      ['in-parties', 'integration', 'Intégration par parties ?', r`$\int_a^b u'v = [uv]_a^b - \int_a^b uv'$`],
      ['us-ln', 'usuelles', r`$\ln(ab)$ pour $a, b > 0$ ?`, r`$\ln a + \ln b$`],
      ['ed-ay', 'equadiff', r`Solutions de $y' = ay$ ?`, r`$y = Ce^{ax}$, $C \in \mathbb{R}$`],
      ['ge-scalaire', 'geometrie', 'Produit scalaire en coordonnées ?', r`$xx' + yy' + zz'$`],
      ['ge-dist', 'geometrie', 'Distance d\'un point à un plan ?', r`$\frac{|ax_0 + by_0 + cz_0 + d|}{\sqrt{a^2 + b^2 + c^2}}$`],
      ['pr-bayes', 'probabilites', 'Formule de Bayes ?', r`$P(B|A) = \frac{P(B)P(A|B)}{P(A)}$`],
      ['pr-binom', 'probabilites', r`$E(X)$ et $V(X)$ pour $\mathcal{B}(n, p)$ ?`, r`$E(X) = np$, $V(X) = np(1-p)$`],
      ['st-var', 'statistique', 'Formule de la variance ?', r`$V(X) = E(X^2) - E(X)^2$`],
    ].map(([id, topic, front, back]) => ({ id: id as string, topic: topicOf(topic as string), front: front as string, back: back as string })),
    questions: ISE_QCM.map((q) => ({
      id: `ise-${q.id}`, topic: topicOf(q.chapter), chapter: q.chapter, kind: 'single' as const, statement: q.statement, explanation: q.explanation,
      difficulty: q.difficulty, choices: q.choices.map((c, i) => ({ label: c.label, correct: i === q.correct })),
    })),
    mindmaps: [{
      id: 'ise-programme', topic: topicOf('complexes'), title: '[Exemple] Programme de mathématiques ISE',
      nodes: [
        { id: 'root', label: 'Maths ISE' },
        { id: 'cx', label: 'Complexes' }, { id: 'fn', label: 'Fonctions' }, { id: 'su', label: 'Suites' }, { id: 'in', label: 'Intégration' },
        { id: 'us', label: 'Fonctions usuelles' }, { id: 'ed', label: 'Équa. diff.' }, { id: 'ge', label: 'Géométrie' }, { id: 'pr', label: 'Probabilités' }, { id: 'st', label: 'Statistique' },
        { id: 'cx1', label: 'Module, argument' }, { id: 'cx2', label: 'Moivre' }, { id: 'cx3', label: 'Racines n-ièmes' },
        { id: 'fn1', label: 'Limites' }, { id: 'fn2', label: 'TVI' }, { id: 'fn3', label: 'Dérivation' },
        { id: 'in1', label: 'Parties' }, { id: 'in2', label: 'Chgt de variable' },
        { id: 'pr1', label: 'Dénombrement' }, { id: 'pr2', label: 'Conditionnelles' }, { id: 'pr3', label: 'Loi binomiale' },
      ],
      links: [
        ...['cx', 'fn', 'su', 'in', 'us', 'ed', 'ge', 'pr', 'st'].map((to) => ({ from: 'root', to })),
        { from: 'cx', to: 'cx1' }, { from: 'cx', to: 'cx2' }, { from: 'cx', to: 'cx3' },
        { from: 'fn', to: 'fn1' }, { from: 'fn', to: 'fn2' }, { from: 'fn', to: 'fn3' },
        { from: 'in', to: 'in1' }, { from: 'in', to: 'in2' },
        { from: 'pr', to: 'pr1' }, { from: 'pr', to: 'pr2' }, { from: 'pr', to: 'pr3' },
      ],
    }],
    annales: [{
      id: 'demo-ise-2026', exam: 'ISE-CYCLE-LONG', year: 2026, title: '[Exemple] Sujet de démonstration (fictif)', example: true,
      themes: [
        { chapter: 'complexes', count: 3 }, { chapter: 'fonctions', count: 4 }, { chapter: 'suites', count: 2 }, { chapter: 'integration', count: 3 },
        { chapter: 'usuelles', count: 2 }, { chapter: 'geometrie', count: 2 }, { chapter: 'probabilites', count: 3 }, { chapter: 'statistique', count: 1 },
      ],
    }],
  };
}
void T;
