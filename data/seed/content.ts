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
