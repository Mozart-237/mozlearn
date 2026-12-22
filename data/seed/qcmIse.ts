// QCM de démonstration pour le concours ISE (cycle long / AS) — mathématiques niveau terminale/CPGE.
// ⚠ Contenu rédigé par une IA : NON RELU (reviewed = 0). Étiquette affichée : « Exemple/QCM IA non relu ».
// Chaque QCM porte un test exécutable (`test`) qui, appliqué à CHAQUE choix, doit être vrai pour la bonne réponse
// et faux pour les trois autres. Le test recalcule la valeur indépendamment (force brute, différences finies,
// simpson, dénombrement, itération…). tests/wp_c1.mjs exécute tous ces tests : aucun QCM n'est publié sans eux.

const r = String.raw;

export type Choice = { label: string; value: unknown };
export type IseQcm = {
  id: string;
  chapter: string;
  difficulty: number;
  statement: string;
  explanation: string;
  choices: Choice[];
  correct: number;
  test: (value: any) => boolean;
};

export const ISE_CHAPTERS = [
  'complexes', 'fonctions', 'suites', 'integration', 'usuelles', 'equadiff', 'geometrie', 'probabilites', 'statistique',
] as const;
export type IseChapter = (typeof ISE_CHAPTERS)[number];

export const ISE_CHAPTER_NAMES: Record<IseChapter, string> = {
  complexes: 'Nombres complexes',
  fonctions: 'Fonctions numériques : limites, continuité, dérivation',
  suites: 'Suites numériques',
  integration: 'Calcul intégral',
  usuelles: 'Fonctions usuelles (ln, exp, trigonométrie, puissances)',
  equadiff: 'Équations différentielles y′ = ay',
  geometrie: 'Géométrie : vecteurs, produit scalaire, plans',
  probabilites: 'Probabilités et dénombrement',
  statistique: 'Statistique descriptive',
};

// ---------- outils de vérification (indépendants des formules utilisées pour écrire l'énoncé) ----------
type C = [number, number];
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cdiv = (a: C, b: C): C => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const cadd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const cexp = (t: number): C => [Math.cos(t), Math.sin(t)];
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;
const nearC = (a: C, b: C, tol = 1e-9) => near(a[0], b[0], tol) && near(a[1], b[1], tol);
const deriv = (f: (x: number) => number, x: number, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
function simpson(f: (x: number) => number, a: number, b: number, n = 2000): number {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let k = 1; k < n; k += 1) s += f(a + k * h) * (k % 2 ? 4 : 2);
  return (s * h) / 3;
}
const dot = (u: number[], v: number[]) => u.reduce((s, x, k) => s + x * v[k], 0);
const norm = (u: number[]) => Math.sqrt(dot(u, u));
const binom = (n: number, k: number) => {
  let c = 1;
  for (let i = 1; i <= k; i += 1) c = (c * (n - k + i)) / i;
  return Math.round(c);
};

let counter = 0;
const POSITIONS = [1, 3, 0, 2, 2, 0, 3, 1];
function q(
  id: string, chapter: IseChapter, difficulty: number, statement: string, explanation: string,
  right: [string, unknown], wrong: [[string, unknown], [string, unknown], [string, unknown]], test: (v: any) => boolean,
): IseQcm {
  const pos = POSITIONS[counter % POSITIONS.length];
  counter += 1;
  const all: Choice[] = wrong.map(([label, value]) => ({ label, value }));
  all.splice(pos, 0, { label: right[0], value: right[1] });
  return { id, chapter, difficulty, statement, explanation, choices: all, correct: pos, test };
}

export const ISE_QCM: IseQcm[] = [
  // ===== Nombres complexes =====
  q('cx01', 'complexes', 1, r`Quel est le module du nombre complexe $z = 3 + 4i$ ?`,
    r`$|z| = \sqrt{3^2 + 4^2} = \sqrt{25} = 5$.`,
    ['5', 5], [['7', 7], ['25', 25], [r`$\sqrt{7}$`, Math.sqrt(7)]], (v) => near(v, Math.hypot(3, 4))),
  q('cx02', 'complexes', 1, r`Calculer $(1 + 2i)(3 - i)$.`,
    r`$(1+2i)(3-i) = 3 - i + 6i - 2i^2 = 3 + 5i + 2 = 5 + 5i$.`,
    ['5 + 5i', [5, 5]], [['3 − 2i', [3, -2]], ['1 + 5i', [1, 5]], ['5 − 5i', [5, -5]]], (v) => nearC(v, cmul([1, 2], [3, -1]))),
  q('cx03', 'complexes', 2, r`Écrire $\frac{2 + i}{1 - i}$ sous forme algébrique.`,
    r`On multiplie par le conjugué : $\frac{(2+i)(1+i)}{2} = \frac{1 + 3i}{2}$.`,
    [r`$\frac{1}{2} + \frac{3}{2}i$`, [0.5, 1.5]], [[r`$\frac{3}{2} + \frac{1}{2}i$`, [1.5, 0.5]], [r`$\frac{1}{2} - \frac{3}{2}i$`, [0.5, -1.5]], ['1 + 3i', [1, 3]]],
    (v) => nearC(v, cdiv([2, 1], [1, -1]))),
  q('cx04', 'complexes', 2, r`Un argument de $z = 1 + i\sqrt{3}$ est :`,
    r`$|z| = 2$, $\cos\theta = \frac{1}{2}$ et $\sin\theta = \frac{\sqrt{3}}{2}$, donc $\theta = \frac{\pi}{3}$.`,
    [r`$\frac{\pi}{3}$`, Math.PI / 3], [[r`$\frac{\pi}{6}$`, Math.PI / 6], [r`$\frac{2\pi}{3}$`, (2 * Math.PI) / 3], [r`$-\frac{\pi}{3}$`, -Math.PI / 3]],
    (v) => near(v, Math.atan2(Math.sqrt(3), 1))),
  q('cx05', 'complexes', 2, r`Calculer $(1 + i)^8$.`,
    r`$(1+i)^2 = 2i$, donc $(1+i)^8 = (2i)^4 = 16 i^4 = 16$.`,
    ['16', [16, 0]], [['8', [8, 0]], ['16i', [0, 16]], ['−16', [-16, 0]]],
    (v) => { let z: C = [1, 0]; for (let k = 0; k < 8; k += 1) z = cmul(z, [1, 1]); return nearC(v, z, 1e-9); }),
  q('cx06', 'complexes', 2, r`Soit $z = \cos\frac{\pi}{3} + i\sin\frac{\pi}{3}$. Que vaut $z^6$ ?`,
    r`Formule de Moivre : $z^6 = \cos 2\pi + i\sin 2\pi = 1$.`,
    ['1', [1, 0]], [['−1', [-1, 0]], ['i', [0, 1]], ['6', [6, 0]]],
    (v) => { let z: C = [1, 0]; for (let k = 0; k < 6; k += 1) z = cmul(z, cexp(Math.PI / 3)); return nearC(v, z, 1e-9); }),
  q('cx07', 'complexes', 3, r`Quel est le produit des trois solutions complexes de l'équation $z^3 = 8$ ?`,
    r`Les solutions sont $2$, $2e^{2i\pi/3}$ et $2e^{4i\pi/3}$ : leur produit vaut $8e^{2i\pi} = 8$ (relations coefficients-racines).`,
    ['8', 8], [['2', 2], ['−8', -8], ['24', 24]],
    (v) => { let p: C = [1, 0]; for (let k = 0; k < 3; k += 1) p = cmul(p, [2 * Math.cos((2 * Math.PI * k) / 3), 2 * Math.sin((2 * Math.PI * k) / 3)]); return near(v, p[0], 1e-9) && near(p[1], 0, 1e-9); }),
  q('cx08', 'complexes', 2, r`Résoudre dans $ℂ$ : $z^2 + 2z + 5 = 0$.`,
    r`$\Delta = 4 - 20 = -16 = (4i)^2$, donc $z = \frac{-2 \pm 4i}{2} = -1 \pm 2i$.`,
    ['−1 ± 2i', [-1, 2]], [['1 ± 2i', [1, 2]], ['−1 ± 4i', [-1, 4]], ['−2 ± 4i', [-2, 4]]],
    (v) => { const z = v as C; const p = cadd(cadd(cmul(z, z), [2 * z[0], 2 * z[1]]), [5, 0]); return nearC(p, [0, 0], 1e-9); }),
  q('cx09', 'complexes', 1, r`Que vaut $e^{i\pi}$ ?`,
    r`$e^{i\pi} = \cos\pi + i\sin\pi = -1$.`,
    ['−1', [-1, 0]], [['1', [1, 0]], ['i', [0, 1]], ['−i', [0, -1]]], (v) => nearC(v, cexp(Math.PI), 1e-9)),
  q('cx10', 'complexes', 2, r`Quel est le module de $\frac{1 + i\sqrt{3}}{1 - i}$ ?`,
    r`$\frac{|1 + i\sqrt{3}|}{|1 - i|} = \frac{2}{\sqrt{2}} = \sqrt{2}$.`,
    [r`$\sqrt{2}$`, Math.SQRT2], [['2', 2], [r`$\frac{\sqrt{2}}{2}$`, Math.SQRT1_2], [r`$2\sqrt{2}$`, 2 * Math.SQRT2]],
    (v) => near(v, Math.hypot(...cdiv([1, Math.sqrt(3)], [1, -1])))),
  q('cx11', 'complexes', 2, r`Quelle est la somme des racines cinquièmes de l'unité ?`,
    r`Les racines sont $e^{2ik\pi/5}$, $k = 0,\dots,4$ ; leur somme est nulle (somme d'une suite géométrique de raison $\ne 1$ dont la raison élevée à la puissance 5 vaut 1).`,
    ['0', 0], [['1', 1], ['5', 5], ['−1', -1]],
    (v) => { let s: C = [0, 0]; for (let k = 0; k < 5; k += 1) s = cadd(s, cexp((2 * Math.PI * k) / 5)); return near(v, s[0], 1e-9) && near(s[1], 0, 1e-9); }),

  // ===== Fonctions numériques =====
  q('fn01', 'fonctions', 1, r`Calculer $\lim_{x \to 0} \frac{\sin 3x}{x}$.`,
    r`$\frac{\sin 3x}{x} = 3 \cdot \frac{\sin 3x}{3x} \to 3 \times 1 = 3$.`,
    ['3', 3], [['1', 1], ['0', 0], [r`$\frac{1}{3}$`, 1 / 3]], (v) => near(v, Math.sin(3e-4) / 1e-4, 1e-4)),
  q('fn02', 'fonctions', 1, r`Calculer $\lim_{x \to +\infty} \frac{3x^2 + 1}{x^2 - 5x}$.`,
    r`On factorise par $x^2$ : $\frac{3 + 1/x^2}{1 - 5/x} \to 3$.`,
    ['3', 3], [['0', 0], ['1', 1], ['−5', -5]], (v) => { const x = 1e8; return near(v, (3 * x * x + 1) / (x * x - 5 * x), 1e-3); }),
  q('fn03', 'fonctions', 1, r`Calculer $\lim_{x \to 0} \frac{e^x - 1}{x}$.`,
    r`C'est le nombre dérivé de $\exp$ en $0$ : $\exp'(0) = 1$.`,
    ['1', 1], [['0', 0], ['2', 2], ['−1', -1]], (v) => near(v, (Math.exp(1e-6) - 1) / 1e-6, 1e-4)),
  q('fn04', 'fonctions', 1, r`Calculer $\lim_{x \to 1} \frac{x^2 - 1}{x - 1}$.`,
    r`Pour $x \ne 1$, $\frac{x^2-1}{x-1} = x + 1 \to 2$.`,
    ['2', 2], [['0', 0], ['1', 1], [r`$\frac{1}{2}$`, 0.5]], (v) => { const x = 1 + 1e-7; return near(v, (x * x - 1) / (x - 1), 1e-5); }),
  q('fn05', 'fonctions', 2, r`Calculer $\lim_{x \to 0} \frac{1 - \cos x}{x^2}$.`,
    r`$1 - \cos x = 2\sin^2\frac{x}{2}$, donc le quotient tend vers $\frac{1}{2}$.`,
    [r`$\frac{1}{2}$`, 0.5], [['1', 1], ['0', 0], ['2', 2]], (v) => { const x = 1e-2; return near(v, (1 - Math.cos(x)) / (x * x), 1e-4); }),
  q('fn06', 'fonctions', 2, r`Quelle est la dérivée de $f(x) = x \ln x$ sur $]0, +\infty[$ ?`,
    r`$f'(x) = 1 \cdot \ln x + x \cdot \frac{1}{x} = \ln x + 1$.`,
    [r`$\ln x + 1$`, (x: number) => Math.log(x) + 1], [[r`$\ln x$`, (x: number) => Math.log(x)], [r`$\frac{1}{x}$`, (x: number) => 1 / x], [r`$\ln x + x$`, (x: number) => Math.log(x) + x]],
    (g) => [0.5, 1.7, 3].every((x) => near(deriv((t) => t * Math.log(t), x), g(x), 1e-5))),
  q('fn07', 'fonctions', 3, r`Quelle est la dérivée de $f(x) = e^{2x}\cos x$ ?`,
    r`$f'(x) = 2e^{2x}\cos x - e^{2x}\sin x = e^{2x}(2\cos x - \sin x)$.`,
    [r`$e^{2x}(2\cos x - \sin x)$`, (x: number) => Math.exp(2 * x) * (2 * Math.cos(x) - Math.sin(x))],
    [[r`$e^{2x}(\cos x - \sin x)$`, (x: number) => Math.exp(2 * x) * (Math.cos(x) - Math.sin(x))], [r`$2e^{2x}\cos x$`, (x: number) => 2 * Math.exp(2 * x) * Math.cos(x)], [r`$-2e^{2x}\sin x$`, (x: number) => -2 * Math.exp(2 * x) * Math.sin(x)]],
    (g) => [-0.7, 0.3, 1.1].every((x) => near(deriv((t) => Math.exp(2 * t) * Math.cos(t), x), g(x), 1e-4 * Math.max(1, Math.abs(g(x)))))),
  q('fn08', 'fonctions', 3, r`Quelle est la dérivée de $f(x) = \frac{x^2 + 1}{x + 1}$ sur $]-1, +\infty[$ ?`,
    r`$f'(x) = \frac{2x(x+1) - (x^2+1)}{(x+1)^2} = \frac{x^2 + 2x - 1}{(x+1)^2}$.`,
    [r`$\frac{x^2 + 2x - 1}{(x+1)^2}$`, (x: number) => (x * x + 2 * x - 1) / ((x + 1) ** 2)],
    [[r`$\frac{2x}{(x+1)^2}$`, (x: number) => (2 * x) / ((x + 1) ** 2)], [r`$\frac{x^2 - 2x - 1}{(x+1)^2}$`, (x: number) => (x * x - 2 * x - 1) / ((x + 1) ** 2)], [r`$\frac{2x}{1}$`, (x: number) => 2 * x]],
    (g) => [0, 0.5, 2, 5].every((x) => near(deriv((t) => (t * t + 1) / (t + 1), x), g(x), 1e-5))),
  q('fn09', 'fonctions', 2, r`Combien de solutions réelles l'équation $x^3 + x - 1 = 0$ admet-elle ?`,
    r`$f(x) = x^3 + x - 1$ est strictement croissante ($f' = 3x^2 + 1 > 0$), continue, avec $f(0) = -1 < 0 < f(1) = 1$ : le théorème des valeurs intermédiaires donne exactement une solution.`,
    ['1', 1], [['0', 0], ['2', 2], ['3', 3]],
    (v) => { let c = 0; let prev = -125 + -5 - 1; for (let x = -5 + 0.001; x <= 5; x += 0.001) { const y = x ** 3 + x - 1; if (prev < 0 !== y < 0) c += 1; prev = y; } return v === c; }),
  q('fn10', 'fonctions', 2, r`Soit $f(x) = \frac{x^2 - 4}{x - 2}$ pour $x \ne 2$. Quelle valeur donner à $f(2)$ pour que $f$ soit continue en $2$ ?`,
    r`Pour $x \ne 2$, $f(x) = x + 2 \to 4$ : il faut $f(2) = 4$.`,
    ['4', 4], [['2', 2], ['0', 0], ['1', 1]], (v) => { const x = 2 + 1e-6; return near(v, (x * x - 4) / (x - 2), 1e-4); }),
  q('fn11', 'fonctions', 2, r`Quelle est l'équation de la tangente à la courbe de $f(x) = x^2$ au point d'abscisse $3$ ?`,
    r`$f'(3) = 6$ et $f(3) = 9$ : $y = 6(x - 3) + 9 = 6x - 9$.`,
    ['y = 6x − 9', [6, -9]], [['y = 6x + 9', [6, 9]], ['y = 3x − 9', [3, -9]], ['y = 9x − 6', [9, -6]]],
    (v) => { const m = deriv((t) => t * t, 3); return near(v[0], m, 1e-5) && near(v[1], 9 - m * 3, 1e-4); }),

  // ===== Suites =====
  q('su01', 'suites', 1, r`Soit $(u_n)$ définie par $u_0 = 2$ et $u_{n+1} = 3u_n - 1$. Que vaut $u_3$ ?`,
    r`$u_1 = 5$, $u_2 = 14$, $u_3 = 41$.`,
    ['41', 41], [['27', 27], ['38', 38], ['44', 44]], (v) => { let u = 2; for (let k = 0; k < 3; k += 1) u = 3 * u - 1; return v === u; }),
  q('su02', 'suites', 1, r`$(u_n)$ est arithmétique de premier terme $u_0 = 5$ et de raison $3$. Calculer $u_0 + u_1 + \dots + u_9$.`,
    r`Dix termes, $u_9 = 32$ : somme $= 10 \times \frac{5 + 32}{2} = 185$.`,
    ['185', 185], [['175', 175], ['160', 160], ['190', 190]], (v) => { let s = 0; for (let k = 0; k < 10; k += 1) s += 5 + 3 * k; return v === s; }),
  q('su03', 'suites', 1, r`Calculer la somme $1 + \frac{1}{2} + \frac{1}{4} + \frac{1}{8} + \dots$ (série géométrique de raison $\frac{1}{2}$).`,
    r`$\sum_{k \ge 0} (1/2)^k = \frac{1}{1 - 1/2} = 2$.`,
    ['2', 2], [['1', 1], [r`$\frac{3}{2}$`, 1.5], ['4', 4]], (v) => { let s = 0; for (let k = 0; k < 60; k += 1) s += 0.5 ** k; return near(v, s, 1e-9); }),
  q('su04', 'suites', 1, r`Quelle est la limite de $u_n = \frac{2n + 1}{n + 3}$ quand $n \to +\infty$ ?`,
    r`$u_n = \frac{2 + 1/n}{1 + 3/n} \to 2$.`,
    ['2', 2], [[r`$\frac{1}{3}$`, 1 / 3], ['0', 0], ['1', 1]], (v) => { const n = 1e9; return near(v, (2 * n + 1) / (n + 3), 1e-6); }),
  q('su05', 'suites', 2, r`Soit $u_0 = 0$ et $u_{n+1} = \frac{u_n}{2} + 1$. Quelle est la limite de $(u_n)$ ?`,
    r`La suite est croissante et majorée par $2$ ; la limite $\ell$ vérifie $\ell = \frac{\ell}{2} + 1$, donc $\ell = 2$.`,
    ['2', 2], [['1', 1], ['0', 0], ['4', 4]], (v) => { let u = 0; for (let k = 0; k < 200; k += 1) u = u / 2 + 1; return near(v, u, 1e-9); }),
  q('su06', 'suites', 1, r`Calculer $\sum_{k=1}^{10} k^2$.`,
    r`$\frac{n(n+1)(2n+1)}{6}$ avec $n = 10$ : $\frac{10 \cdot 11 \cdot 21}{6} = 385$.`,
    ['385', 385], [['55', 55], ['3025', 3025], ['330', 330]], (v) => { let s = 0; for (let k = 1; k <= 10; k += 1) s += k * k; return v === s; }),
  q('su07', 'suites', 2, r`Soit $u_0 = 0$, $u_1 = 1$ et $u_{n+2} = u_{n+1} + u_n$. Que vaut $u_{10}$ ?`,
    r`0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55 : $u_{10} = 55$.`,
    ['55', 55], [['89', 89], ['34', 34], ['144', 144]], (v) => { let a = 0; let b = 1; for (let k = 0; k < 10; k += 1) [a, b] = [b, a + b]; return v === a; }),
  q('su08', 'suites', 2, r`Quelle est la limite de $u_n = n \sin\frac{1}{n}$ ?`,
    r`Avec $t = \frac{1}{n} \to 0$ : $\frac{\sin t}{t} \to 1$.`,
    ['1', 1], [['0', 0], ['2', 2], ['−1', -1]], (v) => { const n = 1e6; return near(v, n * Math.sin(1 / n), 1e-6); }),

  // ===== Intégration =====
  q('in01', 'integration', 2, r`Calculer $\int_0^1 x e^x \, dx$.`,
    r`Par parties ($u = x$, $v' = e^x$) : $[xe^x - e^x]_0^1 = (e - e) - (0 - 1) = 1$.`,
    ['1', 1], [[r`$e - 1$`, Math.E - 1], [r`$e$`, Math.E], ['0', 0]], (v) => near(v, simpson((x) => x * Math.exp(x), 0, 1), 1e-8)),
  q('in02', 'integration', 2, r`Calculer $\int_1^e \frac{\ln x}{x} \, dx$.`,
    r`Avec $u = \ln x$ : $\left[\frac{(\ln x)^2}{2}\right]_1^e = \frac{1}{2}$.`,
    [r`$\frac{1}{2}$`, 0.5], [['1', 1], [r`$e$`, Math.E], [r`$\frac{1}{e}$`, 1 / Math.E]], (v) => near(v, simpson((x) => Math.log(x) / x, 1, Math.E), 1e-8)),
  q('in03', 'integration', 3, r`Calculer $\int_0^{\pi/2} x \cos x \, dx$.`,
    r`Par parties : $[x \sin x]_0^{\pi/2} - \int_0^{\pi/2}\sin x\,dx = \frac{\pi}{2} - 1$.`,
    [r`$\frac{\pi}{2} - 1$`, Math.PI / 2 - 1], [[r`$\frac{\pi}{2}$`, Math.PI / 2], [r`$1 - \frac{\pi}{2}$`, 1 - Math.PI / 2], ['1', 1]], (v) => near(v, simpson((x) => x * Math.cos(x), 0, Math.PI / 2), 1e-8)),
  q('in04', 'integration', 2, r`Calculer $\int_0^1 \frac{2x}{1 + x^2} \, dx$.`,
    r`Avec $u = 1 + x^2$, $du = 2x\,dx$ : $[\ln(1 + x^2)]_0^1 = \ln 2$.`,
    [r`$\ln 2$`, Math.LN2], [['1', 1], [r`$\ln 3$`, Math.log(3)], [r`$2\ln 2$`, 2 * Math.LN2]], (v) => near(v, simpson((x) => (2 * x) / (1 + x * x), 0, 1), 1e-8)),
  q('in05', 'integration', 3, r`Calculer $\int_0^1 x\sqrt{1 + x^2} \, dx$.`,
    r`Avec $u = 1 + x^2$ : $\frac{1}{2}\int_1^2 \sqrt{u}\,du = \frac{1}{3}\left(2\sqrt{2} - 1\right)$.`,
    [r`$\frac{2\sqrt{2} - 1}{3}$`, (2 * Math.SQRT2 - 1) / 3], [[r`$\frac{2\sqrt{2}}{3}$`, (2 * Math.SQRT2) / 3], [r`$2\sqrt{2} - 1$`, 2 * Math.SQRT2 - 1], [r`$\sqrt{2} - 1$`, Math.SQRT2 - 1]],
    (v) => near(v, simpson((x) => x * Math.sqrt(1 + x * x), 0, 1), 1e-8)),
  q('in06', 'integration', 1, r`Quelle est l'aire du domaine compris entre les courbes de $y = x$ et $y = x^2$ sur $[0, 1]$ ?`,
    r`$\int_0^1 (x - x^2)\,dx = \frac{1}{2} - \frac{1}{3} = \frac{1}{6}$.`,
    [r`$\frac{1}{6}$`, 1 / 6], [[r`$\frac{1}{3}$`, 1 / 3], [r`$\frac{1}{2}$`, 0.5], [r`$\frac{1}{12}$`, 1 / 12]], (v) => near(v, simpson((x) => x - x * x, 0, 1), 1e-9)),
  q('in07', 'integration', 2, r`Quelle est la valeur moyenne de $\sin^2 x$ sur $[0, \pi]$ ?`,
    r`$\sin^2 x = \frac{1 - \cos 2x}{2}$ : $\frac{1}{\pi}\int_0^\pi \sin^2 x\,dx = \frac{1}{2}$.`,
    [r`$\frac{1}{2}$`, 0.5], [['1', 1], [r`$\frac{1}{\pi}$`, 1 / Math.PI], [r`$\frac{\pi}{2}$`, Math.PI / 2]], (v) => near(v, simpson((x) => Math.sin(x) ** 2, 0, Math.PI) / Math.PI, 1e-8)),
  q('in08', 'integration', 1, r`Calculer $\int_0^1 \frac{dx}{1 + x^2}$.`,
    r`Une primitive est $\arctan x$ : $\arctan 1 - \arctan 0 = \frac{\pi}{4}$.`,
    [r`$\frac{\pi}{4}$`, Math.PI / 4], [[r`$\frac{\pi}{2}$`, Math.PI / 2], [r`$\ln 2$`, Math.LN2], ['1', 1]], (v) => near(v, simpson((x) => 1 / (1 + x * x), 0, 1), 1e-8)),
  q('in09', 'integration', 1, r`Calculer $\int_{-1}^{1} x^3 \, dx$.`,
    r`La fonction $x \mapsto x^3$ est impaire : l'intégrale sur $[-1, 1]$ est nulle.`,
    ['0', 0], [[r`$\frac{1}{2}$`, 0.5], ['2', 2], ['−1', -1]], (v) => near(v, simpson((x) => x ** 3, -1, 1), 1e-9)),

  // ===== Fonctions usuelles =====
  q('us01', 'usuelles', 1, r`Simplifier $\ln 8 - 3\ln 2$.`,
    r`$\ln 8 = 3\ln 2$, donc la différence vaut $0$.`,
    ['0', 0], [[r`$\ln 2$`, Math.LN2], ['1', 1], [r`$2\ln 2$`, 2 * Math.LN2]], (v) => near(v, Math.log(8) - 3 * Math.log(2), 1e-12)),
  q('us02', 'usuelles', 1, r`Résoudre $e^{2x} = 5$.`,
    r`$2x = \ln 5$, donc $x = \frac{\ln 5}{2}$.`,
    [r`$\frac{\ln 5}{2}$`, Math.log(5) / 2], [[r`$\ln 10$`, Math.log(10)], [r`$2\ln 5$`, 2 * Math.log(5)], [r`$\ln\frac{5}{2}$`, Math.log(2.5)]], (v) => near(Math.exp(2 * v), 5, 1e-9)),
  q('us03', 'usuelles', 2, r`Résoudre $\ln(x - 1) + \ln(x + 1) = \ln 8$.`,
    r`Domaine : $x > 1$. Alors $x^2 - 1 = 8$, $x = 3$ (on rejette $-3$).`,
    ['x = 3', 3], [['x = 9', 9], ['x = 7', 7], [r`$x = \sqrt{7}$`, Math.sqrt(7)]], (v) => v > 1 && near(Math.log(v - 1) + Math.log(v + 1), Math.log(8), 1e-9)),
  q('us04', 'usuelles', 2, r`Quelle est la somme des solutions de $\sin x = \frac{1}{2}$ dans $[0, \pi]$ ?`,
    r`Les solutions sont $\frac{\pi}{6}$ et $\frac{5\pi}{6}$ ; leur somme vaut $\pi$.`,
    [r`$\pi$`, Math.PI], [[r`$\frac{\pi}{6}$`, Math.PI / 6], [r`$\frac{5\pi}{6}$`, (5 * Math.PI) / 6], [r`$\frac{2\pi}{3}$`, (2 * Math.PI) / 3]],
    (v) => { const roots: number[] = []; const f = (x: number) => Math.sin(x) - 0.5; const n = 100000; for (let k = 0; k < n; k += 1) { const a = (Math.PI * k) / n; const b = (Math.PI * (k + 1)) / n; if (f(a) < 0 !== f(b) < 0) roots.push((a + b) / 2); } return roots.length === 2 && near(v, roots[0] + roots[1], 1e-4); }),
  q('us05', 'usuelles', 2, r`Si $\sin x = \frac{1}{3}$, que vaut $\cos 2x$ ?`,
    r`$\cos 2x = 1 - 2\sin^2 x = 1 - \frac{2}{9} = \frac{7}{9}$.`,
    [r`$\frac{7}{9}$`, 7 / 9], [[r`$\frac{1}{9}$`, 1 / 9], [r`$-\frac{7}{9}$`, -7 / 9], [r`$\frac{8}{9}$`, 8 / 9]], (v) => near(v, Math.cos(2 * Math.asin(1 / 3)), 1e-12)),
  q('us06', 'usuelles', 1, r`Calculer $8^{2/3}$.`,
    r`$8^{2/3} = (8^{1/3})^2 = 2^2 = 4$.`,
    ['4', 4], [['2', 2], [r`$\frac{16}{3}$`, 16 / 3], ['12', 12]], (v) => near(v, Math.pow(8, 2 / 3), 1e-9)),
  q('us07', 'usuelles', 2, r`Quel est le plus petit entier naturel $n$ pour lequel $\ln(n^2 - 4)$ est défini ?`,
    r`Il faut $n^2 - 4 > 0$, soit $|n| > 2$ : le plus petit entier naturel convenable est $3$.`,
    ['3', 3], [['2', 2], ['4', 4], ['5', 5]], (v) => { let n = 0; while (!(n * n - 4 > 0)) n += 1; return v === n; }),
  q('us08', 'usuelles', 2, r`Quelle est la limite de $x \ln x$ quand $x \to 0^+$ ?`,
    r`Croissances comparées : $x \ln x \to 0$.`,
    ['0', 0], [['−1', -1], ['1', 1], ['2', 2]], (v) => { const x = 1e-9; return near(v, x * Math.log(x), 1e-6); }),

  // ===== Équations différentielles =====
  q('ed01', 'equadiff', 1, r`Quelle est la solution de $y' = 3y$ avec $y(0) = 2$ ?`,
    r`Les solutions sont $y = Ce^{3x}$ ; $y(0) = 2$ donne $C = 2$.`,
    [r`$2e^{3x}$`, (x: number) => 2 * Math.exp(3 * x)], [[r`$3e^{2x}$`, (x: number) => 3 * Math.exp(2 * x)], [r`$2e^{x/3}$`, (x: number) => 2 * Math.exp(x / 3)], [r`$2e^{-3x}$`, (x: number) => 2 * Math.exp(-3 * x)]],
    (y) => near(y(0), 2, 1e-12) && [-0.5, 0.2, 1].every((x) => near(deriv(y, x), 3 * y(x), 1e-4 * Math.max(1, Math.abs(y(x)))))),
  q('ed02', 'equadiff', 2, r`Soit $y$ la solution de $y' + 2y = 0$ telle que $y(1) = 1$. Que vaut $y(0)$ ?`,
    r`$y = Ce^{-2x}$ et $y(1) = Ce^{-2} = 1$, donc $C = e^2 = y(0)$.`,
    [r`$e^2$`, Math.E ** 2], [[r`$e^{-2}$`, Math.E ** -2], ['1', 1], ['2', 2]], (v) => { const C = 1 / Math.exp(-2); return near(v, C, 1e-9); }),
  q('ed03', 'equadiff', 3, r`Soit $y$ la solution de $y' = 2y + 6$ avec $y(0) = 1$. Quelle est son expression ?`,
    r`Solution particulière $-3$ ; solution générale $Ce^{2x} - 3$ ; $y(0) = 1$ donne $C = 4$.`,
    [r`$4e^{2x} - 3$`, (x: number) => 4 * Math.exp(2 * x) - 3], [[r`$e^{2x}$`, (x: number) => Math.exp(2 * x)], [r`$3e^{2x} - 2$`, (x: number) => 3 * Math.exp(2 * x) - 2], [r`$4e^{2x} + 3$`, (x: number) => 4 * Math.exp(2 * x) + 3]],
    (y) => near(y(0), 1, 1e-12) && [-0.5, 0.2, 1].every((x) => near(deriv(y, x), 2 * y(x) + 6, 1e-4 * Math.max(1, Math.abs(y(x)))))),
  q('ed04', 'equadiff', 2, r`Une quantité vérifie $y' = -0{,}5\,y$. Au bout de quel temps $t$ est-elle divisée par 2 ?`,
    r`$y(t) = y(0)e^{-t/2}$ ; $e^{-t/2} = \frac{1}{2}$ donne $t = 2\ln 2 \approx 1{,}39$.`,
    [r`$2\ln 2$`, 2 * Math.LN2], [[r`$\ln 2$`, Math.LN2], [r`$\frac{\ln 2}{2}$`, Math.LN2 / 2], ['2', 2]], (v) => near(Math.exp(-0.5 * v), 0.5, 1e-9)),

  // ===== Géométrie =====
  q('ge01', 'geometrie', 1, r`Calculer le produit scalaire de $u = (1, 2, 3)$ et $v = (2, -1, 4)$.`,
    r`$1 \cdot 2 + 2 \cdot (-1) + 3 \cdot 4 = 2 - 2 + 12 = 12$.`,
    ['12', 12], [['8', 8], ['14', 14], ['16', 16]], (v) => v === dot([1, 2, 3], [2, -1, 4])),
  q('ge02', 'geometrie', 1, r`Quelle est la norme du vecteur $u = (2, 3, 6)$ ?`,
    r`$\sqrt{4 + 9 + 36} = \sqrt{49} = 7$.`,
    ['7', 7], [['11', 11], ['5', 5], ['13', 13]], (v) => near(v, norm([2, 3, 6]))),
  q('ge03', 'geometrie', 2, r`Pour quelle valeur de $m$ les vecteurs $u = (1, -2, 1)$ et $v = (3, 1, m)$ sont-ils orthogonaux ?`,
    r`$u \cdot v = 3 - 2 + m = 1 + m = 0$, donc $m = -1$.`,
    ['m = −1', -1], [['m = 1', 1], ['m = −5', -5], ['m = 5', 5]], (m) => dot([1, -2, 1], [3, 1, m]) === 0),
  q('ge04', 'geometrie', 2, r`Quelle est une équation du plan passant par $A(1,0,0)$, $B(0,1,0)$ et $C(0,0,1)$ ?`,
    r`Un vecteur normal est $AB \times AC = (1, 1, 1)$ (produit vectoriel des vecteurs $AB$ et $AC$) ; avec $A$ : $x + y + z = 1$.`,
    ['x + y + z = 1', [1, 1, 1, 1]], [['x + y + z = 0', [1, 1, 1, 0]], ['x + y − z = 1', [1, 1, -1, 1]], ['2x + y + z = 1', [2, 1, 1, 1]]],
    (p) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].every((P) => dot(p.slice(0, 3), P) === p[3])),
  q('ge05', 'geometrie', 3, r`Quelle est la distance du point $M(2, 1, 0)$ au plan d'équation $x + 2y - 2z + 1 = 0$ ?`,
    r`$d = \frac{|2 + 2 - 0 + 1|}{\sqrt{1 + 4 + 4}} = \frac{5}{3}$.`,
    [r`$\frac{5}{3}$`, 5 / 3], [['5', 5], [r`$\frac{5}{9}$`, 5 / 9], [r`$\frac{3}{5}$`, 3 / 5]],
    (v) => { const n = [1, 2, -2]; const M = [2, 1, 0]; const t = -(dot(n, M) + 1) / dot(n, n); const foot = M.map((m, k) => m + t * n[k]); return near(v, norm(M.map((m, k) => m - foot[k])), 1e-9) && near(dot(n, foot) + 1, 0, 1e-9); }),
  q('ge06', 'geometrie', 2, r`Quel est l'angle entre $u = (1, 0, 0)$ et $v = (1, 1, 0)$ ?`,
    r`$\cos\theta = \frac{u \cdot v}{\|u\|\|v\|} = \frac{1}{\sqrt{2}}$, donc $\theta = \frac{\pi}{4}$.`,
    [r`$\frac{\pi}{4}$`, Math.PI / 4], [[r`$\frac{\pi}{2}$`, Math.PI / 2], [r`$\frac{\pi}{3}$`, Math.PI / 3], [r`$\frac{\pi}{6}$`, Math.PI / 6]],
    (v) => near(v, Math.acos(dot([1, 0, 0], [1, 1, 0]) / (norm([1, 0, 0]) * norm([1, 1, 0]))), 1e-9)),
  q('ge07', 'geometrie', 2, r`Quelle est l'aire du parallélogramme construit sur $u = (2, 0, 0)$ et $v = (1, 3, 0)$ ?`,
    r`Norme du produit vectoriel : $u \times v = (0, 0, 6)$, d'où l'aire $6$.`,
    ['6', 6], [['3', 3], ['2', 2], ['7', 7]],
    (v) => { const u = [2, 0, 0]; const w = [1, 3, 0]; const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; return near(v, norm(cross)); }),
  q('ge08', 'geometrie', 1, r`La droite passe par $A(1, 2, 3)$ et a pour vecteur directeur $d = (1, -1, 2)$. Quel point obtient-on pour $t = 2$ ?`,
    r`$A + 2d = (1 + 2,\; 2 - 2,\; 3 + 4) = (3, 0, 7)$.`,
    ['(3, 0, 7)', [3, 0, 7]], [['(2, 1, 5)', [2, 1, 5]], ['(3, 4, 7)', [3, 4, 7]], ['(2, 0, 5)', [2, 0, 5]]],
    (p) => [1, 2, 3].map((a, k) => a + 2 * [1, -1, 2][k]).every((x, k) => x === p[k])),

  // ===== Probabilités =====
  q('pr01', 'probabilites', 1, r`Combien y a-t-il de façons de choisir 3 élèves parmi 10 (sans ordre) ?`,
    r`$C_{10}^{3} = \frac{10 \cdot 9 \cdot 8}{3 \cdot 2 \cdot 1} = 120$.`,
    ['120', 120], [['720', 720], ['1000', 1000], ['30', 30]],
    (v) => { let c = 0; for (let a = 0; a < 10; a += 1) for (let b = a + 1; b < 10; b += 1) for (let d = b + 1; d < 10; d += 1) c += 1; return v === c && c === binom(10, 3); }),
  q('pr02', 'probabilites', 2, r`Combien d'anagrammes distincts le mot PAPA possède-t-il ?`,
    r`$\frac{4!}{2!\,2!} = 6$.`,
    ['6', 6], [['24', 24], ['12', 12], ['4', 4]],
    (v) => { const set = new Set<string>(); const rec = (cur: string, rest: string[]) => { if (!rest.length) { set.add(cur); return; } rest.forEach((ch, k) => rec(cur + ch, rest.filter((_, j) => j !== k))); }; rec('', ['P', 'A', 'P', 'A']); return v === set.size; }),
  q('pr03', 'probabilites', 1, r`On lance deux dés équilibrés. Quelle est la probabilité que la somme soit 7 ?`,
    r`6 couples favorables sur 36 : $\frac{6}{36} = \frac{1}{6}$.`,
    [r`$\frac{1}{6}$`, 1 / 6], [[r`$\frac{1}{12}$`, 1 / 12], [r`$\frac{7}{36}$`, 7 / 36], [r`$\frac{1}{36}$`, 1 / 36]],
    (v) => { let c = 0; for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) if (a + b === 7) c += 1; return near(v, c / 36, 1e-12); }),
  q('pr04', 'probabilites', 2, r`On sait que $P(A) = 0{,}4$, $P(B) = 0{,}5$ et $P(A \cap B) = 0{,}2$. Calculer $P(A | B)$.`,
    r`$P(A | B) = \frac{P(A \cap B)}{P(B)} = \frac{0{,}2}{0{,}5} = 0{,}4$ (ici $A$ et $B$ sont indépendants).`,
    ['0,4', 0.4], [['0,5', 0.5], ['0,2', 0.2], ['0,8', 0.8]], (v) => near(v, 0.2 / 0.5, 1e-12)),
  q('pr05', 'probabilites', 2, r`Une urne $U_1$ contient 2 boules rouges et 3 bleues, une urne $U_2$ contient 4 rouges et 1 bleue. On choisit une urne au hasard puis on tire une boule. Quelle est la probabilité qu'elle soit rouge ?`,
    r`Formule des probabilités totales : $\frac{1}{2}\cdot\frac{2}{5} + \frac{1}{2}\cdot\frac{4}{5} = \frac{3}{5}$.`,
    [r`$\frac{3}{5}$`, 0.6], [[r`$\frac{1}{2}$`, 0.5], [r`$\frac{6}{25}$`, 0.24], [r`$\frac{2}{5}$`, 0.4]],
    (v) => { let red = 0; let total = 0; for (const urn of [[2, 3], [4, 1]]) for (let k = 0; k < 5; k += 1) { total += 1; if (k < urn[0]) red += 1; } return near(v, red / total, 1e-12); }),
  q('pr06', 'probabilites', 3, r`Même expérience (urne $U_1$ : 2 rouges, 3 bleues ; urne $U_2$ : 4 rouges, 1 bleue). La boule tirée est rouge. Quelle est la probabilité qu'elle vienne de $U_2$ ?`,
    r`Bayes : $\frac{\frac{1}{2}\cdot\frac{4}{5}}{\frac{3}{5}} = \frac{2}{3}$.`,
    [r`$\frac{2}{3}$`, 2 / 3], [[r`$\frac{4}{5}$`, 0.8], [r`$\frac{1}{2}$`, 0.5], [r`$\frac{3}{5}$`, 0.6]],
    (v) => { let fromU2 = 0; let red = 0; [[2, 3], [4, 1]].forEach((urn, i) => { for (let k = 0; k < 5; k += 1) if (k < urn[0]) { red += 1; if (i === 1) fromU2 += 1; } }); return near(v, fromU2 / red, 1e-12); }),
  q('pr07', 'probabilites', 2, r`Soit $X$ de loi binomiale $B(5, \frac{1}{2})$. Calculer $P(X = 2)$.`,
    r`$C_{5}^{2}\left(\frac{1}{2}\right)^5 = \frac{10}{32} = 0{,}3125$.`,
    ['0,3125', 0.3125], [['0,5', 0.5], ['0,25', 0.25], ['0,4', 0.4]],
    (v) => { let c = 0; for (let m = 0; m < 32; m += 1) { let bits = 0; for (let b = 0; b < 5; b += 1) bits += (m >> b) & 1; if (bits === 2) c += 1; } return near(v, c / 32, 1e-12); }),
  q('pr08', 'probabilites', 2, r`$X$ prend les valeurs 0, 1, 2 avec les probabilités 0,2 ; 0,5 ; 0,3. Calculer la variance de $X$.`,
    r`$E(X) = 1{,}1$, $E(X^2) = 0{,}5 + 1{,}2 = 1{,}7$, donc $V(X) = 1{,}7 - 1{,}21 = 0{,}49$.`,
    ['0,49', 0.49], [['1,7', 1.7], ['1,1', 1.1], ['0,7', 0.7]],
    (v) => { const xs = [0, 1, 2]; const ps = [0.2, 0.5, 0.3]; const m = xs.reduce((s, x, k) => s + x * ps[k], 0); return near(v, xs.reduce((s, x, k) => s + (x - m) ** 2 * ps[k], 0), 1e-12); }),
  q('pr09', 'probabilites', 2, r`Une urne contient 4 boules rouges et 6 noires. On tire deux boules sans remise. Quelle est la probabilité d'obtenir deux boules rouges ?`,
    r`$\frac{C_{4}^{2}}{C_{10}^{2}} = \frac{6}{45} = \frac{2}{15}$.`,
    [r`$\frac{2}{15}$`, 2 / 15], [[r`$\frac{4}{25}$`, 0.16], [r`$\frac{1}{5}$`, 0.2], [r`$\frac{1}{3}$`, 1 / 3]],
    (v) => { let good = 0; let all = 0; for (let a = 0; a < 10; a += 1) for (let b = a + 1; b < 10; b += 1) { all += 1; if (a < 4 && b < 4) good += 1; } return near(v, good / all, 1e-12); }),

  // ===== Statistique =====
  q('st01', 'statistique', 1, r`Quelle est la moyenne de la série 12 ; 15 ; 11 ; 18 ; 14 ?`,
    r`$\frac{12 + 15 + 11 + 18 + 14}{5} = \frac{70}{5} = 14$.`,
    ['14', 14], [['15', 15], ['13,5', 13.5], ['12', 12]], (v) => near(v, [12, 15, 11, 18, 14].reduce((s, x) => s + x, 0) / 5)),
  q('st02', 'statistique', 2, r`Quel est l'écart-type (population) de la série 2 ; 4 ; 4 ; 4 ; 5 ; 5 ; 7 ; 9 ?`,
    r`Moyenne 5 ; variance $\frac{9 + 1 + 1 + 1 + 0 + 0 + 4 + 16}{8} = 4$ ; écart-type $2$.`,
    ['2', 2], [['4', 4], ['2,5', 2.5], [r`$\sqrt{5}$`, Math.sqrt(5)]], (v) => { const d = [2, 4, 4, 4, 5, 5, 7, 9]; const m = d.reduce((s, x) => s + x, 0) / d.length; return near(v, Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / d.length)); }),
  q('st03', 'statistique', 1, r`Quelle est la médiane de la série 7 ; 3 ; 9 ; 1 ; 5 ; 8 ?`,
    r`Série ordonnée : 1, 3, 5, 7, 8, 9. Effectif pair : médiane $= \frac{5 + 7}{2} = 6$.`,
    ['6', 6], [['5', 5], ['7', 7], ['5,5', 5.5]], (v) => { const s = [7, 3, 9, 1, 5, 8].sort((a, b) => a - b); return near(v, (s[2] + s[3]) / 2); }),
  q('st04', 'statistique', 3, r`Points $(x, y)$ : $(1,2)$, $(2,4)$, $(3,5)$, $(4,4)$, $(5,5)$. Quelle est la pente de la droite de régression de $y$ en $x$ ?`,
    r`$x̄ = 3$, $ȳ = 4$ ; $\sum (x - x̄)(y - ȳ) = 6$, $\sum (x - x̄)^2 = 10$ : pente $= 0{,}6$.`,
    ['0,6', 0.6], [['0,5', 0.5], ['1', 1], ['0,4', 0.4]],
    (v) => { const P = [[1, 2], [2, 4], [3, 5], [4, 4], [5, 5]]; const mx = P.reduce((s, p) => s + p[0], 0) / 5; const my = P.reduce((s, p) => s + p[1], 0) / 5; return near(v, P.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / P.reduce((s, p) => s + (p[0] - mx) ** 2, 0), 1e-12); }),
  q('st05', 'statistique', 1, r`Un élève a 10 (coefficient 2), 14 (coefficient 3) et 8 (coefficient 1). Quelle est sa moyenne pondérée ?`,
    r`$\frac{2 \cdot 10 + 3 \cdot 14 + 1 \cdot 8}{6} = \frac{70}{6} = \frac{35}{3} \approx 11{,}67$.`,
    [r`$\frac{35}{3}$`, 35 / 3], [['12', 12], ['10,67', 10.67], ['11', 11]], (v) => near(v, (2 * 10 + 3 * 14 + 8) / 6, 1e-12)),
];
