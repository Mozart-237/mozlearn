import type { I18n } from '../types';

const r = String.raw; // garde les antislashs des formules LaTeX tels quels

// ⚠ Contenu de DÉMONSTRATION : rédigé pour tester l'application, non relu par un enseignant.
// Il est marqué « non relu » dans l'application (colonne reviewed = 0) jusqu'à validation humaine.

export type LessonSeed = { title: I18n; body: string; durationMin: number; difficulty: number };
export type TopicSeed = {
  key: string;
  subject: string; // code de matière
  name: I18n;
  summary: I18n;
  formulas?: string;
  lessons: LessonSeed[];
};

export const TOPICS: TopicSeed[] = [
  {
    key: 'algebre',
    subject: 'mathematiques',
    name: { fr: 'Algèbre : équations et inéquations', en: 'Algebra: equations and inequalities' },
    summary: { fr: 'Second degré, identités remarquables, inéquations.', en: 'Quadratics, identities, inequalities.' },
    formulas: r`## Identités remarquables
$$(a+b)^2 = a^2 + 2ab + b^2$$
$$(a-b)^2 = a^2 - 2ab + b^2$$
$$a^2 - b^2 = (a-b)(a+b)$$
## Second degré
> Pour $ax^2 + bx + c = 0$ avec $a \neq 0$ :
$$\Delta = b^2 - 4ac$$
- $\Delta > 0$ : deux solutions $x = \frac{-b \pm \sqrt{\Delta}}{2a}$
- $\Delta = 0$ : une solution $x = \frac{-b}{2a}$
- $\Delta < 0$ : aucune solution réelle
## Puissances
- $a^m \times a^n = a^{m+n}$
- $\frac{a^m}{a^n} = a^{m-n}$
- $(a^m)^n = a^{mn}$`,
    lessons: [
      {
        title: { fr: 'Résoudre une équation du second degré', en: 'Solving a quadratic equation' },
        durationMin: 10,
        difficulty: 2,
        body: r`# Équation du second degré
Une équation du second degré s'écrit $ax^2 + bx + c = 0$ avec $a \neq 0$.
## Méthode
- Calculer le discriminant $\Delta = b^2 - 4ac$.
- Selon le signe de $\Delta$, conclure : deux, une ou aucune solution réelle.
- Appliquer la formule $x = \frac{-b \pm \sqrt{\Delta}}{2a}$ quand $\Delta \geq 0$.
> À retenir : calcule toujours $\Delta$ en premier, même si l'équation semble simple.
## Exemple
Résoudre $x^2 - 5x + 6 = 0$. Ici $a = 1$, $b = -5$, $c = 6$.
$$\Delta = (-5)^2 - 4 \times 1 \times 6 = 25 - 24 = 1$$
Comme $\Delta > 0$, il y a deux solutions :
$$x = \frac{5 - 1}{2} = 2 \quad \text{ou} \quad x = \frac{5 + 1}{2} = 3$$
L'ensemble des solutions est $\{2 ; 3\}$.`,
      },
      {
        title: { fr: 'Inéquations du premier degré', en: 'First-degree inequalities' },
        durationMin: 6,
        difficulty: 1,
        body: r`# Inéquations du premier degré
Résoudre une inéquation, c'est comme résoudre une équation, avec **une règle en plus**.
> Quand on multiplie ou divise par un nombre **négatif**, on change le sens de l'inégalité.
## Exemple
Résoudre $-2x + 6 \geq 0$.
- On soustrait $6$ : $-2x \geq -6$.
- On divise par $-2$ (négatif, donc le sens change) : $x \leq 3$.
L'ensemble des solutions est l'intervalle $]-\infty ; 3]$.`,
      },
    ],
  },
  {
    key: 'analyse',
    subject: 'mathematiques',
    name: { fr: 'Analyse : limites et dérivées', en: 'Analysis: limits and derivatives' },
    summary: { fr: 'Dérivées usuelles, règles de calcul, limites.', en: 'Standard derivatives, rules, limits.' },
    formulas: r`## Dérivées usuelles
- $(k)' = 0$ pour une constante $k$
- $(x^n)' = n x^{n-1}$
- $(\sqrt{x})' = \frac{1}{2\sqrt{x}}$
- $(\frac{1}{x})' = -\frac{1}{x^2}$
- $(e^x)' = e^x$
- $(\ln x)' = \frac{1}{x}$
- $(\sin x)' = \cos x$
- $(\cos x)' = -\sin x$
## Opérations
$$(u+v)' = u' + v'$$
$$(uv)' = u'v + uv'$$
$$\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}$$`,
    lessons: [
      {
        title: { fr: 'Calculer une dérivée', en: 'Computing a derivative' },
        durationMin: 10,
        difficulty: 2,
        body: r`# Calculer une dérivée
La dérivée $f'(x)$ mesure la vitesse de variation de $f$ en $x$.
## Méthode
- Dériver terme par terme (somme).
- Utiliser $(x^n)' = n x^{n-1}$ pour chaque puissance.
- La dérivée d'une constante est $0$.
## Exemple
Soit $f(x) = x^3 - 2x^2 + 5$.
$$f'(x) = 3x^2 - 4x$$
> Pour étudier les variations, on cherche le signe de $f'(x)$ : $f$ croît quand $f'(x) > 0$.`,
      },
      {
        title: { fr: 'Limites en l’infini', en: 'Limits at infinity' },
        durationMin: 8,
        difficulty: 3,
        body: r`# Limites en l'infini
## À connaître
$$\lim_{x \to +\infty} \frac{1}{x} = 0$$
$$\lim_{x \to +\infty} x^2 = +\infty$$
## Polynômes
En $+\infty$ ou $-\infty$, un polynôme se comporte comme son terme de plus haut degré.
Exemple : $\lim_{x \to +\infty} (3x^2 - 5x + 1) = +\infty$, car $3x^2$ domine.
> Attention aux formes indéterminées comme $\infty - \infty$ : il faut factoriser avant de conclure.`,
      },
    ],
  },
  {
    key: 'geometrie',
    subject: 'mathematiques',
    name: { fr: 'Géométrie : triangles, cercles, volumes', en: 'Geometry: triangles, circles, volumes' },
    summary: { fr: 'Pythagore, Thalès, aires et volumes.', en: 'Pythagoras, Thales, areas and volumes.' },
    formulas: r`## Triangle rectangle
$$a^2 + b^2 = c^2$$
où $c$ est l'hypoténuse (côté opposé à l'angle droit).
## Thalès
$$\frac{AM}{AB} = \frac{AN}{AC} = \frac{MN}{BC}$$
## Aires
- Triangle : $\frac{b \times h}{2}$
- Disque : $\pi r^2$
- Périmètre du cercle : $2\pi r$
## Volumes
- Cylindre : $\pi r^2 h$
- Sphère : $\frac{4}{3} \pi r^3$`,
    lessons: [
      {
        title: { fr: 'Le théorème de Pythagore', en: 'The Pythagorean theorem' },
        durationMin: 7,
        difficulty: 1,
        body: r`# Théorème de Pythagore
Dans un triangle **rectangle**, le carré de l'hypoténuse est égal à la somme des carrés des deux autres côtés.
$$c^2 = a^2 + b^2$$
## Exemple
Côtés de l'angle droit : $3$ et $4$.
$$c^2 = 3^2 + 4^2 = 9 + 16 = 25 \quad \text{donc} \quad c = \sqrt{25} = 5$$
> Réciproque : si $c^2 = a^2 + b^2$, alors le triangle est rectangle.`,
      },
      {
        title: { fr: 'Aires et volumes usuels', en: 'Common areas and volumes' },
        durationMin: 6,
        difficulty: 1,
        body: r`# Aires et volumes
Pense à toujours indiquer l'**unité** : cm² pour une aire, cm³ pour un volume.
- Aire d'un disque de rayon $r$ : $\pi r^2$
- Volume d'un cylindre : aire de la base fois la hauteur, soit $\pi r^2 h$
## Exemple
Disque de rayon $3$ cm : $\pi \times 3^2 = 9\pi \approx 28{,}27$ cm².`,
      },
    ],
  },
  {
    key: 'probabilites',
    subject: 'mathematiques',
    name: { fr: 'Probabilités et dénombrement', en: 'Probability and counting' },
    summary: { fr: 'Probabilité simple, arrangements, combinaisons.', en: 'Basic probability, arrangements, combinations.' },
    formulas: r`## Probabilité
$$P(A) = \frac{\text{cas favorables}}{\text{cas possibles}}$$
$$P(\text{non } A) = 1 - P(A)$$
## Dénombrement
$$n! = n \times (n-1) \times \dots \times 2 \times 1$$
$$A_n^p = \frac{n!}{(n-p)!}$$
$$C_n^p = \frac{n!}{p!\,(n-p)!}$$
> Arrangement : l'ordre compte. Combinaison : l'ordre ne compte pas.`,
    lessons: [
      {
        title: { fr: 'Calculer une probabilité', en: 'Computing a probability' },
        durationMin: 6,
        difficulty: 1,
        body: r`# Calculer une probabilité
Quand tous les résultats sont équiprobables :
$$P(A) = \frac{\text{nombre de cas favorables}}{\text{nombre de cas possibles}}$$
## Exemple
On lance un dé à six faces. Probabilité d'obtenir un nombre pair ($2$, $4$ ou $6$) :
$$P = \frac{3}{6} = \frac{1}{2}$$
> Une probabilité est toujours comprise entre $0$ et $1$.`,
      },
      {
        title: { fr: 'Arrangements et combinaisons', en: 'Arrangements and combinations' },
        durationMin: 9,
        difficulty: 3,
        body: r`# Arrangements et combinaisons
- **Arrangement** $A_n^p$ : choisir $p$ éléments parmi $n$ **en tenant compte de l'ordre**.
- **Combinaison** $C_n^p$ : choisir $p$ éléments parmi $n$ **sans tenir compte de l'ordre**.
## Exemple
Choisir $2$ délégués parmi $5$ élèves (l'ordre ne compte pas) :
$$C_5^2 = \frac{5!}{2! \times 3!} = \frac{120}{2 \times 6} = 10$$`,
      },
    ],
  },
  {
    key: 'suites',
    subject: 'logique',
    name: { fr: 'Suites logiques et numériques', en: 'Number and logic sequences' },
    summary: { fr: 'Suites arithmétiques et géométriques.', en: 'Arithmetic and geometric sequences.' },
    formulas: r`## Suite arithmétique (raison $r$)
$$u_n = u_0 + n r$$
$$S = \frac{(n+1)(u_0 + u_n)}{2}$$
## Suite géométrique (raison $q$)
$$u_n = u_0 \times q^n$$`,
    lessons: [
      {
        title: { fr: 'Reconnaître une suite', en: 'Recognizing a sequence' },
        durationMin: 7,
        difficulty: 2,
        body: r`# Reconnaître une suite
Regarde d'abord la **différence** entre deux termes consécutifs, puis leur **rapport**.
- Différence constante : suite arithmétique.
- Rapport constant : suite géométrique.
## Exemples
- $2, 5, 8, 11, \dots$ : on ajoute $3$ à chaque fois, donc $r = 3$ et le terme suivant est $14$.
- $3, 6, 12, 24, \dots$ : on multiplie par $2$ à chaque fois, donc $q = 2$ et le terme suivant est $48$.
> Si ni la différence ni le rapport ne sont constants, cherche une règle mixte (alternance, carrés, Fibonacci…).`,
      },
    ],
  },
  {
    key: 'mecanique',
    subject: 'sciences_physiques',
    name: { fr: 'Mécanique : vitesse, force, énergie', en: 'Mechanics: speed, force, energy' },
    summary: { fr: 'Vitesse moyenne, poids, énergie cinétique.', en: 'Average speed, weight, kinetic energy.' },
    formulas: r`## Formules
- Vitesse moyenne : $v = \frac{d}{t}$
- Deuxième loi de Newton : $F = m a$
- Poids : $P = m g$ avec $g \approx 9{,}8$ N/kg
- Énergie cinétique : $E_c = \frac{1}{2} m v^2$
- Travail d'une force : $W = F \times d$
> Convertir : $1$ km/h $= \frac{1}{3{,}6}$ m/s.`,
    lessons: [
      {
        title: { fr: 'Vitesse et mouvement', en: 'Speed and motion' },
        durationMin: 7,
        difficulty: 1,
        body: r`# Vitesse moyenne
$$v = \frac{d}{t}$$
Avec $d$ en mètres et $t$ en secondes, $v$ est en m/s. Avec $d$ en km et $t$ en heures, $v$ est en km/h.
## Exemple
Un véhicule parcourt $150$ km en $2$ h :
$$v = \frac{150}{2} = 75 \text{ km/h}$$
> Pour passer de km/h à m/s, divise par $3{,}6$.`,
      },
    ],
  },
  {
    key: 'chimie',
    subject: 'sciences_physiques',
    name: { fr: 'Chimie : quantité de matière et concentrations', en: 'Chemistry: amount of substance and concentration' },
    summary: { fr: 'Mole, masse molaire, concentration, pH.', en: 'Mole, molar mass, concentration, pH.' },
    formulas: r`## Formules
- Quantité de matière : $n = \frac{m}{M}$ ($m$ en g, $M$ en g/mol)
- Concentration : $C = \frac{n}{V}$ ($V$ en L)
- pH : $pH = -\log [H_3O^+]$`,
    lessons: [
      {
        title: { fr: 'La quantité de matière', en: 'Amount of substance' },
        durationMin: 7,
        difficulty: 2,
        body: r`# La quantité de matière
La mole (mol) permet de compter des particules.
$$n = \frac{m}{M}$$
## Exemple
Masse molaire de l'eau $H_2O$ : $M = 2 \times 1 + 16 = 18$ g/mol.
Pour $18$ g d'eau : $n = \frac{18}{18} = 1$ mol.`,
      },
    ],
  },
  {
    key: 'institutions',
    subject: 'institutions',
    name: { fr: 'Organisations africaines : UA et CEDEAO', en: 'African organizations: AU and ECOWAS' },
    summary: { fr: 'Création, siège et rôle des grandes organisations.', en: 'Creation, headquarters and role of major organizations.' },
    lessons: [
      {
        title: { fr: 'L’Union africaine', en: 'The African Union' },
        durationMin: 5,
        difficulty: 1,
        body: r`# L'Union africaine (UA)
- **Création** : lancée en 2002 à Durban (Afrique du Sud).
- **Prédécesseur** : l'Organisation de l'unité africaine (OUA), fondée en 1963.
- **Siège** : Addis-Abeba (Éthiopie).
> Objectifs : unité, paix, sécurité et développement du continent.`,
      },
      {
        title: { fr: 'La CEDEAO', en: 'ECOWAS' },
        durationMin: 4,
        difficulty: 1,
        body: r`# La CEDEAO
La Communauté économique des États de l'Afrique de l'Ouest a été créée en 1975 par le traité de Lagos.
- **Siège** : Abuja (Nigeria).
- **But** : intégration économique et coopération entre ses États membres.`,
      },
    ],
  },
  {
    key: 'participe',
    subject: 'francais',
    name: { fr: 'Accord du participe passé', en: 'Past participle agreement (French)' },
    summary: { fr: 'Règles avec être et avec avoir.', en: 'Rules with être and avoir.' },
    lessons: [
      {
        title: { fr: 'Accorder le participe passé', en: 'Agreeing the past participle' },
        durationMin: 6,
        difficulty: 2,
        body: r`# Accord du participe passé
- Avec **être** : le participe s'accorde avec le **sujet**. *Elles sont parties.*
- Avec **avoir** : le participe s'accorde avec le **COD placé avant le verbe**. *Les fleurs que j'ai cueillies.*
> Si le COD est placé après le verbe, le participe ne s'accorde pas : *J'ai cueilli des fleurs.*`,
      },
    ],
  },
  {
    key: 'perfect',
    subject: 'anglais',
    name: { fr: 'Present perfect ou prétérit ?', en: 'Present perfect or simple past?' },
    summary: { fr: 'Choisir le bon temps en anglais.', en: 'Choosing the right tense.' },
    lessons: [
      {
        title: { fr: 'Present perfect et simple past', en: 'Present perfect and simple past' },
        durationMin: 6,
        difficulty: 2,
        body: r`# Present perfect ou simple past ?
- **Simple past** : action terminée à un moment précis du passé. *I lived in Paris in 2019.*
- **Present perfect** (have/has + participe passé) : lien avec le présent, ou durée jusqu'à maintenant. *I have lived here for five years.*
> Avec une date précise (yesterday, in 2019, last week), on utilise le simple past.`,
      },
    ],
  },
];

// ---------- Annales d'exemple (fictives) ----------
export type ChoiceSeed = { label: I18n; correct?: boolean };
export type QuestionSeed = {
  key: string;
  topic: string; // clé de thème
  kind: 'single' | 'multiple' | 'true_false' | 'numeric' | 'short_text';
  statement: string;
  explanation: string;
  difficulty: number;
  points?: number;
  frequency?: number; // 0 = inconnue (valeur par défaut, jamais inventée)
  answerKey?: { numeric?: number; tolerance?: number; accepted?: string[] };
  choices?: ChoiceSeed[];
};
export type PastPaperSeed = {
  key: string;
  examCode: string;
  year: number;
  subject: string;
  title: I18n;
  durationMin: number;
  questions: QuestionSeed[];
};

const T: I18n = { fr: 'Vrai', en: 'True', pt: 'Verdadeiro', ar: 'صحيح' };
const F: I18n = { fr: 'Faux', en: 'False', pt: 'Falso', ar: 'خطأ' };
const c = (fr: string, correct = false): ChoiceSeed => ({ label: { fr }, correct });

export const PAST_PAPERS: PastPaperSeed[] = [
  {
    key: 'fp2026cg',
    examCode: 'DEMO-FP',
    year: 2026,
    subject: 'culture_generale',
    title: {
      fr: '[Exemple] Culture générale et mathématiques 2026',
      en: '[Example] General knowledge and mathematics 2026',
    },
    durationMin: 60,
    questions: [
      {
        key: 'fp1', topic: 'institutions', kind: 'single', difficulty: 1,
        statement: 'Où se trouve le siège de l’Union africaine ?',
        explanation: 'Le siège de l’Union africaine est à Addis-Abeba, en Éthiopie.',
        choices: [c('Addis-Abeba', true), c('Abuja'), c('Nairobi'), c('Dakar')],
      },
      {
        key: 'fp2', topic: 'institutions', kind: 'true_false', difficulty: 1,
        statement: 'L’Union africaine a remplacé l’Organisation de l’unité africaine (OUA).',
        explanation: 'L’OUA, fondée en 1963, a laissé la place à l’Union africaine, lancée en 2002.',
        choices: [{ label: T, correct: true }, { label: F }],
      },
      {
        key: 'fp3', topic: 'algebre', kind: 'single', difficulty: 2,
        statement: r`Quelles sont les solutions de $x^2 - 5x + 6 = 0$ ?`,
        explanation: r`$\Delta = 25 - 24 = 1$ donc $x = \frac{5 \pm 1}{2}$, soit $2$ ou $3$.`,
        choices: [c(r`$\{2 ; 3\}$`, true), c(r`$\{-2 ; -3\}$`), c(r`$\{1 ; 6\}$`), c(r`$\{-1 ; 6\}$`)],
      },
      {
        key: 'fp4', topic: 'analyse', kind: 'single', difficulty: 1,
        statement: r`Quelle est la dérivée de $x^3$ ?`,
        explanation: r`On applique $(x^n)' = n x^{n-1}$ avec $n = 3$ : $3x^2$.`,
        choices: [c(r`$3x^2$`, true), c(r`$x^2$`), c(r`$3x$`), c(r`$\frac{x^4}{4}$`)],
      },
      {
        key: 'fp5', topic: 'algebre', kind: 'multiple', difficulty: 2,
        statement: 'Quels nombres sont premiers ? (plusieurs réponses possibles)',
        explanation: '2 et 11 n’ont que deux diviseurs (1 et eux-mêmes). 9 = 3 × 3 et 15 = 3 × 5 ne sont pas premiers.',
        choices: [c('2', true), c('9'), c('11', true), c('15')],
      },
      {
        key: 'fp6', topic: 'geometrie', kind: 'numeric', difficulty: 2,
        statement: r`Aire d'un disque de rayon $3$ cm, arrondie au centième (en cm²). Prendre $\pi \approx 3{,}14159$.`,
        explanation: r`$\pi r^2 = \pi \times 9 \approx 28{,}27$ cm².`,
        answerKey: { numeric: 28.27, tolerance: 0.01 },
      },
    ],
  },
  {
    key: 'sante2026sp',
    examCode: 'DEMO-SANTE',
    year: 2026,
    subject: 'sciences_physiques',
    title: { fr: '[Exemple] Sciences physiques 2026', en: '[Example] Physical sciences 2026' },
    durationMin: 45,
    questions: [
      {
        key: 'sp1', topic: 'mecanique', kind: 'numeric', difficulty: 1,
        statement: 'Un véhicule parcourt 150 km en 2 h. Quelle est sa vitesse moyenne, en km/h ?',
        explanation: r`$v = \frac{d}{t} = \frac{150}{2} = 75$ km/h.`,
        answerKey: { numeric: 75, tolerance: 0 },
      },
      {
        key: 'sp2', topic: 'mecanique', kind: 'single', difficulty: 1,
        statement: r`Quel est le poids d'un objet de masse $5$ kg ? On prend $g = 10$ N/kg.`,
        explanation: r`$P = m g = 5 \times 10 = 50$ N.`,
        choices: [c('50 N', true), c('5 N'), c('15 N'), c('0,5 N')],
      },
      {
        key: 'sp3', topic: 'chimie', kind: 'single', difficulty: 2,
        statement: r`Quelle est la quantité de matière de $36$ g d'eau ($M = 18$ g/mol) ?`,
        explanation: r`$n = \frac{m}{M} = \frac{36}{18} = 2$ mol.`,
        choices: [c('2 mol', true), c('0,5 mol'), c('18 mol'), c('54 mol')],
      },
      {
        key: 'sp4', topic: 'chimie', kind: 'short_text', difficulty: 1,
        statement: 'Quel est le symbole chimique du sodium ?',
        explanation: 'Le symbole du sodium est Na (du latin natrium).',
        answerKey: { accepted: ['Na'] },
      },
    ],
  },
];

// ---------- Exercices d'entraînement d'exemple (fictifs, non relus) ----------
// Ils ne viennent d'aucun concours réel : la fréquence au concours reste inconnue (0).
export const EXERCISES: QuestionSeed[] = [
  // Algèbre
  {
    key: 'ex_alg1', topic: 'algebre', kind: 'single', difficulty: 1,
    statement: r`Développer $(x+3)^2$.`,
    explanation: r`$(a+b)^2 = a^2 + 2ab + b^2$ donc $(x+3)^2 = x^2 + 6x + 9$.`,
    choices: [c(r`$x^2 + 6x + 9$`, true), c(r`$x^2 + 9$`), c(r`$x^2 + 3x + 9$`), c(r`$x^2 + 6x + 6$`)],
  },
  {
    key: 'ex_alg2', topic: 'algebre', kind: 'numeric', difficulty: 2,
    statement: r`Résoudre $3x - 7 = 11$. Quelle est la valeur de $x$ ?`,
    explanation: r`$3x = 18$ donc $x = 6$.`,
    answerKey: { numeric: 6, tolerance: 0 },
  },
  {
    key: 'ex_alg3', topic: 'algebre', kind: 'true_false', difficulty: 2,
    statement: r`L'équation $x^2 + 1 = 0$ a deux solutions réelles.`,
    explanation: r`$x^2 = -1$ est impossible dans les réels : le discriminant vaut $0 - 4 = -4 < 0$. Il n'y a aucune solution réelle.`,
    choices: [{ label: T }, { label: F, correct: true }],
  },
  {
    key: 'ex_alg4', topic: 'algebre', kind: 'short_text', difficulty: 3,
    statement: r`Texte à trous : le discriminant de $ax^2 + bx + c$ est $\Delta = b^2 -$ ___.`,
    explanation: r`Le discriminant est $\Delta = b^2 - 4ac$.`,
    answerKey: { accepted: ['4ac', '4 a c', '4*a*c', '4×a×c'] },
  },
  // Analyse
  {
    key: 'ex_ana1', topic: 'analyse', kind: 'single', difficulty: 1,
    statement: r`Quelle est la dérivée de $5x^2$ ?`,
    explanation: r`$(5x^2)' = 5 \times 2x = 10x$.`,
    choices: [c(r`$10x$`, true), c(r`$5x$`), c(r`$10x^2$`), c(r`$\frac{5x^3}{3}$`)],
  },
  {
    key: 'ex_ana2', topic: 'analyse', kind: 'single', difficulty: 2,
    statement: r`Quelle est la limite de $\frac{1}{x}$ quand $x \to +\infty$ ?`,
    explanation: r`Quand $x$ devient très grand, $\frac{1}{x}$ se rapproche de $0$.`,
    choices: [c('$0$', true), c('$1$'), c(r`$+\infty$`), c(r`$-\infty$`)],
  },
  {
    key: 'ex_ana3', topic: 'analyse', kind: 'numeric', difficulty: 2,
    statement: r`Soit $f(x) = x^2 + 3x$. Calculer $f'(2)$.`,
    explanation: r`$f'(x) = 2x + 3$ donc $f'(2) = 4 + 3 = 7$.`,
    answerKey: { numeric: 7, tolerance: 0 },
  },
  {
    key: 'ex_ana4', topic: 'analyse', kind: 'true_false', difficulty: 2,
    statement: 'Une fonction dérivable en un point est continue en ce point.',
    explanation: 'C’est un théorème : dérivable implique continue. La réciproque est fausse (par exemple la valeur absolue en 0).',
    choices: [{ label: T, correct: true }, { label: F }],
  },
  // Géométrie
  {
    key: 'ex_geo1', topic: 'geometrie', kind: 'numeric', difficulty: 1,
    statement: 'Quel est le périmètre, en cm, d’un rectangle de 8 cm sur 5 cm ?',
    explanation: r`$P = 2 \times (8 + 5) = 26$ cm.`,
    answerKey: { numeric: 26, tolerance: 0 },
  },
  {
    key: 'ex_geo2', topic: 'geometrie', kind: 'numeric', difficulty: 2,
    statement: 'Un triangle rectangle a deux côtés de l’angle droit de 6 cm et 8 cm. Quelle est la longueur de l’hypoténuse, en cm ?',
    explanation: r`Pythagore : $\sqrt{6^2 + 8^2} = \sqrt{100} = 10$ cm.`,
    answerKey: { numeric: 10, tolerance: 0 },
  },
  {
    key: 'ex_geo3', topic: 'geometrie', kind: 'single', difficulty: 1,
    statement: 'Quelle est la somme des angles d’un triangle ?',
    explanation: 'Dans un triangle (plan), la somme des angles vaut toujours 180°.',
    choices: [c('180°', true), c('90°'), c('270°'), c('360°')],
  },
  {
    key: 'ex_geo4', topic: 'geometrie', kind: 'single', difficulty: 3,
    statement: 'Quel est le volume d’un cylindre de rayon $r$ et de hauteur $h$ ?',
    explanation: r`Volume = aire de la base × hauteur $= \pi r^2 h$.`,
    choices: [c(r`$\pi r^2 h$`, true), c(r`$2\pi r h$`), c(r`$\frac{1}{3}\pi r^2 h$`), c(r`$\pi r h^2$`)],
  },
  // Probabilités
  {
    key: 'ex_pro1', topic: 'probabilites', kind: 'single', difficulty: 1,
    statement: 'On lance un dé équilibré à six faces. Quelle est la probabilité d’obtenir un nombre pair ?',
    explanation: r`Trois issues favorables (2, 4, 6) sur six : $\frac{3}{6} = \frac{1}{2}$.`,
    choices: [c(r`$\frac{1}{2}$`, true), c(r`$\frac{1}{3}$`), c(r`$\frac{1}{6}$`), c(r`$\frac{2}{3}$`)],
  },
  {
    key: 'ex_pro2', topic: 'probabilites', kind: 'numeric', difficulty: 2,
    statement: 'De combien de façons peut-on choisir 2 élèves parmi 5 (sans tenir compte de l’ordre) ?',
    explanation: r`$\binom{5}{2} = \frac{5 \times 4}{2} = 10$.`,
    answerKey: { numeric: 10, tolerance: 0 },
  },
  {
    key: 'ex_pro3', topic: 'probabilites', kind: 'single', difficulty: 2,
    statement: 'On lance deux pièces équilibrées. Quelle est la probabilité d’obtenir deux fois « face » ?',
    explanation: r`Les deux lancers sont indépendants : $\frac{1}{2} \times \frac{1}{2} = \frac{1}{4}$.`,
    choices: [c(r`$\frac{1}{4}$`, true), c(r`$\frac{1}{2}$`), c(r`$\frac{1}{3}$`), c(r`$\frac{3}{4}$`)],
  },
  {
    key: 'ex_pro4', topic: 'probabilites', kind: 'true_false', difficulty: 2,
    statement: r`Si $A$ et $B$ sont deux événements indépendants, alors $P(A \cap B) = P(A) \times P(B)$.`,
    explanation: 'C’est la définition de l’indépendance de deux événements.',
    choices: [{ label: T, correct: true }, { label: F }],
  },
  // Suites
  {
    key: 'ex_sui1', topic: 'suites', kind: 'numeric', difficulty: 1,
    statement: r`Une suite arithmétique a pour premier terme $u_0 = 2$ et pour raison $3$. Calculer $u_5$.`,
    explanation: r`$u_n = u_0 + n r$ donc $u_5 = 2 + 5 \times 3 = 17$.`,
    answerKey: { numeric: 17, tolerance: 0 },
  },
  {
    key: 'ex_sui2', topic: 'suites', kind: 'numeric', difficulty: 2,
    statement: r`Une suite géométrique a pour premier terme $u_0 = 1$ et pour raison $2$. Calculer $u_6$.`,
    explanation: r`$u_n = u_0 \times q^n$ donc $u_6 = 1 \times 2^6 = 64$.`,
    answerKey: { numeric: 64, tolerance: 0 },
  },
  {
    key: 'ex_sui3', topic: 'suites', kind: 'single', difficulty: 3,
    statement: r`Que vaut la somme $1 + 2 + 3 + \dots + n$ ?`,
    explanation: r`C'est la somme des $n$ premiers entiers : $\frac{n(n+1)}{2}$. Par exemple, pour $n = 4$ : $10 = \frac{4 \times 5}{2}$.`,
    choices: [c(r`$\frac{n(n+1)}{2}$`, true), c(r`$n^2$`), c(r`$\frac{n(n-1)}{2}$`), c(r`$n(n+1)$`)],
  },
  // Mécanique
  {
    key: 'ex_mec1', topic: 'mecanique', kind: 'numeric', difficulty: 1,
    statement: 'Convertir 72 km/h en m/s.',
    explanation: r`$72 \text{ km/h} = \frac{72}{3{,}6} = 20$ m/s.`,
    answerKey: { numeric: 20, tolerance: 0 },
  },
  {
    key: 'ex_mec2', topic: 'mecanique', kind: 'single', difficulty: 1,
    statement: 'Quelle est l’unité de la force dans le Système international ?',
    explanation: 'La force se mesure en newtons (symbole N).',
    choices: [c('Le newton', true), c('Le joule'), c('Le watt'), c('Le pascal')],
  },
  {
    key: 'ex_mec3', topic: 'mecanique', kind: 'numeric', difficulty: 2,
    statement: 'Un objet de masse 4 kg a une accélération de 3 m/s². Quelle est la force résultante, en newtons ?',
    explanation: r`Deuxième loi de Newton : $F = m a = 4 \times 3 = 12$ N.`,
    answerKey: { numeric: 12, tolerance: 0 },
  },
  {
    key: 'ex_mec4', topic: 'mecanique', kind: 'true_false', difficulty: 2,
    statement: 'Un objet immobile ne subit aucune force.',
    explanation: 'Faux : un objet immobile peut subir plusieurs forces qui se compensent (son poids et la réaction du support, par exemple).',
    choices: [{ label: T }, { label: F, correct: true }],
  },
  // Chimie
  {
    key: 'ex_chi1', topic: 'chimie', kind: 'short_text', difficulty: 1,
    statement: 'Quel est le symbole chimique du fer ?',
    explanation: 'Le symbole du fer est Fe (du latin ferrum).',
    answerKey: { accepted: ['Fe'] },
  },
  {
    key: 'ex_chi2', topic: 'chimie', kind: 'single', difficulty: 2,
    statement: 'À 25 °C, le pH d’une solution acide est…',
    explanation: 'Une solution acide a un pH inférieur à 7 ; une solution neutre a un pH égal à 7 ; une solution basique a un pH supérieur à 7.',
    choices: [c('inférieur à 7', true), c('égal à 7'), c('supérieur à 7'), c('toujours égal à 0')],
  },
  {
    key: 'ex_chi3', topic: 'chimie', kind: 'numeric', difficulty: 3,
    statement: r`Quelle est la masse, en grammes, de $3$ mol de dioxyde de carbone $\mathrm{CO_2}$ ? On donne $M = 44$ g/mol.`,
    explanation: r`$m = n \times M = 3 \times 44 = 132$ g.`,
    answerKey: { numeric: 132, tolerance: 0 },
  },
  // Institutions et culture générale
  {
    key: 'ex_ins1', topic: 'institutions', kind: 'single', difficulty: 1,
    statement: 'Quelle est la capitale politique du Cameroun ?',
    explanation: 'La capitale politique du Cameroun est Yaoundé ; Douala est la capitale économique.',
    choices: [c('Yaoundé', true), c('Douala'), c('Garoua'), c('Bafoussam')],
  },
  {
    key: 'ex_ins2', topic: 'institutions', kind: 'single', difficulty: 1,
    statement: 'Que signifie le sigle ONU ?',
    explanation: 'ONU signifie Organisation des Nations unies.',
    choices: [c('Organisation des Nations unies', true), c('Organisation nationale universelle'), c('Office des nations unifiées'), c('Organisation du Nord et de l’Union')],
  },
  {
    key: 'ex_ins3', topic: 'institutions', kind: 'true_false', difficulty: 1,
    statement: 'Le Cameroun se situe en Afrique centrale.',
    explanation: 'Le Cameroun est un pays d’Afrique centrale, au fond du golfe de Guinée.',
    choices: [{ label: T, correct: true }, { label: F }],
  },
  {
    key: 'ex_ins4', topic: 'institutions', kind: 'short_text', difficulty: 2,
    statement: 'Texte à trous : la monnaie utilisée dans les pays de la CEMAC est le franc ___.',
    explanation: 'La monnaie de la CEMAC est le franc CFA (franc de la Coopération financière en Afrique centrale).',
    answerKey: { accepted: ['CFA'] },
  },
  // Français : accord du participe passé
  {
    key: 'ex_par1', topic: 'participe', kind: 'single', difficulty: 2,
    statement: 'Choisir la bonne forme : « Les fleurs que j’ai ___ sont belles. »',
    explanation: 'Avec l’auxiliaire avoir, le participe s’accorde avec le complément d’objet direct placé avant le verbe : « que » représente « les fleurs » (féminin pluriel), donc « cueillies ».',
    choices: [c('cueillies', true), c('cueilli'), c('cueillie'), c('cueillis')],
  },
  {
    key: 'ex_par2', topic: 'participe', kind: 'short_text', difficulty: 2,
    statement: 'Texte à trous : « Elle est ___ (partir) hier matin. »',
    explanation: 'Avec l’auxiliaire être, le participe s’accorde avec le sujet : « elle » est féminin singulier, donc « partie ».',
    answerKey: { accepted: ['partie'] },
  },
  {
    key: 'ex_par3', topic: 'participe', kind: 'single', difficulty: 3,
    statement: 'Choisir la bonne forme : « Ils se sont ___ longuement. » (verbe parler)',
    explanation: 'Dans « se parler », le pronom « se » est complément d’objet indirect (on parle à quelqu’un) : le participe reste invariable.',
    choices: [c('parlé', true), c('parlés'), c('parlée'), c('parlées')],
  },
  // Anglais : present perfect
  {
    key: 'ex_per1', topic: 'perfect', kind: 'single', difficulty: 1,
    statement: 'Complete: “She ___ lived here since 2020.”',
    explanation: 'With a singular subject (she), the present perfect uses “has” + past participle.',
    choices: [c('has', true), c('have'), c('is'), c('had')],
  },
  {
    key: 'ex_per2', topic: 'perfect', kind: 'single', difficulty: 1,
    statement: 'Complete: “I have just ___ my homework.”',
    explanation: 'The present perfect is formed with have/has + past participle: finish → finished.',
    choices: [c('finished', true), c('finish'), c('finishing'), c('finishes')],
  },
  {
    key: 'ex_per3', topic: 'perfect', kind: 'true_false', difficulty: 2,
    statement: 'The sentence “I have seen him yesterday.” is correct English.',
    explanation: 'False. The present perfect is not used with a finished time such as “yesterday”. Say “I saw him yesterday.”',
    choices: [{ label: T }, { label: F, correct: true }],
  },
  // Exercices difficiles (niveaux 4 et 5)
  {
    key: 'ex_alg5', topic: 'algebre', kind: 'single', difficulty: 4,
    statement: r`Quelle est la somme des solutions de $2x^2 - 6x + 4 = 0$ ?`,
    explanation: r`En divisant par 2 : $x^2 - 3x + 2 = 0$, de solutions $1$ et $2$. Leur somme vaut $3$ (c'est aussi $-\frac{b}{a} = \frac{6}{2}$).`,
    choices: [c('$3$', true), c('$-3$'), c('$2$'), c('$6$')],
  },
  {
    key: 'ex_ana5', topic: 'analyse', kind: 'numeric', difficulty: 4,
    statement: r`Soit $f(x) = x^3 - 3x$. Pour quelle valeur positive de $x$ la dérivée de $f$ s'annule-t-elle ?`,
    explanation: r`$f'(x) = 3x^2 - 3 = 3(x^2 - 1)$, qui s'annule pour $x = 1$ ou $x = -1$. La valeur positive est $1$.`,
    answerKey: { numeric: 1, tolerance: 0 },
  },
  {
    key: 'ex_pro5', topic: 'probabilites', kind: 'single', difficulty: 4,
    statement: 'Une urne contient 3 boules rouges et 2 boules bleues. On tire deux boules successivement, sans remise. Quelle est la probabilité d’obtenir deux boules rouges ?',
    explanation: r`Première boule rouge : $\frac{3}{5}$. Ensuite il reste 2 rouges sur 4 boules : $\frac{2}{4}$. Donc $\frac{3}{5} \times \frac{2}{4} = \frac{6}{20} = \frac{3}{10}$.`,
    choices: [c(r`$\frac{3}{10}$`, true), c(r`$\frac{9}{25}$`), c(r`$\frac{3}{5}$`), c(r`$\frac{1}{4}$`)],
  },
  {
    key: 'ex_sui4', topic: 'suites', kind: 'numeric', difficulty: 4,
    statement: r`Une suite vérifie $u_0 = 1$ et $u_{n+1} = 2u_n + 1$. Calculer $u_4$.`,
    explanation: r`$u_1 = 2 \times 1 + 1 = 3$, $u_2 = 7$, $u_3 = 15$, $u_4 = 2 \times 15 + 1 = 31$.`,
    answerKey: { numeric: 31, tolerance: 0 },
  },
  {
    key: 'ex_geo5', topic: 'geometrie', kind: 'numeric', difficulty: 4,
    statement: 'Un cône a un rayon de base de 3 cm et une hauteur de 4 cm. Quelle est la longueur de sa génératrice, en cm ?',
    explanation: r`La hauteur, le rayon et la génératrice forment un triangle rectangle : $\sqrt{3^2 + 4^2} = \sqrt{25} = 5$ cm.`,
    answerKey: { numeric: 5, tolerance: 0 },
  },
  {
    key: 'ex_geo6', topic: 'geometrie', kind: 'numeric', difficulty: 5,
    statement: 'Combien de diagonales possède un polygone convexe à 8 côtés ?',
    explanation: r`Chaque sommet se relie à $8 - 3 = 5$ autres sommets par une diagonale. Chaque diagonale est comptée deux fois : $\frac{8 \times 5}{2} = 20$.`,
    answerKey: { numeric: 20, tolerance: 0 },
  },
];
