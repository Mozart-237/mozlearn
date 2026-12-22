// Banque d'EXEMPLE pour les tests d'aptitude chronométrés (suites, raisonnement logique, calcul rapide, aptitude verbale).
// Contenu rédigé pour MozLearn, étiqueté « Exemple » à l'écran. Chaque réponse est recalculée indépendamment par
// tests/wp_d1.mjs (différences finies, force brute sur les ordres possibles, évaluation de l'expression, lexique,
// tri alphabétique, comparaison de lettres) : aucune question n'est livrée sans cette vérification.
export type AptType = 'sequence' | 'logic' | 'speed' | 'verbal';
export const APT_TYPES: AptType[] = ['sequence', 'logic', 'speed', 'verbal'];

export type AptItem = {
  id: string;
  type: AptType;
  difficulty: 1 | 2 | 3;
  choices: string[];
  correct: number; // index dans choices
  /** suite : termes donnés, le terme suivant est demandé */
  terms?: number[];
  /** logique : [x, y] signifie « x est supérieur à y » ; on demande le plus grand ou le plus petit */
  relations?: [string, string][];
  ask?: 'max' | 'min';
  /** calcul rapide */
  expr?: string;
  /** aptitude verbale (en français) */
  verbal?: 'anagram' | 'alpha_first' | 'alpha_last' | 'synonym';
  word?: string;
};

// Lexique de synonymes de l'exemple : chaque groupe contient des mots interchangeables.
export const SYNONYM_GROUPS: string[][] = [
  ['rapide', 'véloce', 'prompt'],
  ['début', 'commencement', 'départ'],
  ['joyeux', 'gai', 'content'],
  ['triste', 'morose', 'abattu'],
  ['courage', 'bravoure', 'vaillance'],
];

function place(correct: string, others: string[], at: number): { choices: string[]; correct: number } {
  const choices = others.slice();
  choices.splice(at, 0, correct);
  return { choices, correct: at };
}

const seq = (id: string, difficulty: 1 | 2 | 3, terms: number[], answer: number, others: number[], at: number): AptItem =>
  ({ id, type: 'sequence', difficulty, terms, ...place(String(answer), others.map(String), at) });
const calc = (id: string, difficulty: 1 | 2 | 3, expr: string, answer: number, others: number[], at: number): AptItem =>
  ({ id, type: 'speed', difficulty, expr, ...place(String(answer), others.map(String), at) });
const logic = (id: string, difficulty: 1 | 2 | 3, relations: [string, string][], ask: 'max' | 'min', answer: string, others: string[], at: number): AptItem =>
  ({ id, type: 'logic', difficulty, relations, ask, ...place(answer, others, at) });
const verb = (id: string, difficulty: 1 | 2 | 3, verbal: NonNullable<AptItem['verbal']>, word: string | undefined, answer: string, others: string[], at: number): AptItem =>
  ({ id, type: 'verbal', difficulty, verbal, word, ...place(answer, others, at) });

export const APT_BANK: AptItem[] = [
  seq('seq1', 1, [2, 4, 6, 8], 10, [9, 12, 14], 0),
  seq('seq2', 1, [3, 6, 12, 24], 48, [36, 30, 42], 2),
  seq('seq3', 1, [1, 4, 9, 16], 25, [20, 24, 36], 1),
  seq('seq4', 1, [5, 8, 11, 14], 17, [16, 18, 19], 3),
  seq('seq5', 1, [100, 90, 80, 70], 60, [50, 65, 55], 1),
  seq('seq6', 2, [1, 1, 2, 3, 5, 8], 13, [11, 12, 15], 2),
  seq('seq7', 2, [2, 6, 18, 54], 162, [108, 72, 148], 0),
  seq('seq8', 2, [1, 2, 4, 7, 11], 16, [15, 17, 14], 1),
  seq('seq9', 2, [64, 32, 16, 8], 4, [2, 6, 0], 3),
  seq('seq10', 2, [2, 3, 5, 7, 11], 13, [12, 14, 15], 0),
  seq('seq11', 3, [1, 8, 27, 64], 125, [100, 216, 120], 2),
  seq('seq12', 3, [3, 5, 9, 17, 33], 65, [49, 66, 64], 1),

  calc('calc1', 1, '47+38', 85, [75, 84, 95], 1),
  calc('calc2', 1, '125-67', 58, [68, 52, 48], 0),
  calc('calc3', 1, '12*7', 84, [74, 72, 96], 2),
  calc('calc4', 1, '144/12', 12, [14, 11, 13], 3),
  calc('calc5', 1, '240*0.15', 36, [24, 30, 32], 1),
  calc('calc6', 2, '3*17+9', 60, [51, 69, 57], 0),
  calc('calc7', 2, '1000-376', 624, [634, 724, 626], 2),
  calc('calc8', 2, '25*16', 400, [450, 360, 420], 1),
  calc('calc9', 2, '(18+22)*3', 120, [100, 130, 66], 3),
  calc('calc10', 2, '96/8+7', 19, [17, 21, 12], 0),
  calc('calc11', 3, '13*13', 169, [159, 163, 196], 2),
  calc('calc12', 3, '450/9', 50, [45, 54, 40], 1),

  logic('log1', 1, [['A', 'B'], ['B', 'C']], 'max', 'A', ['B', 'C'], 0),
  logic('log2', 1, [['A', 'B'], ['B', 'C']], 'min', 'C', ['A', 'B'], 2),
  logic('log3', 2, [['C', 'D'], ['D', 'B'], ['B', 'A']], 'max', 'C', ['A', 'B', 'D'], 2),
  logic('log4', 2, [['Q', 'P'], ['S', 'Q'], ['R', 'S']], 'min', 'P', ['Q', 'R', 'S'], 3),
  logic('log5', 2, [['A', 'C'], ['B', 'A'], ['B', 'D'], ['D', 'C']], 'max', 'B', ['A', 'C', 'D'], 0),
  logic('log6', 3, [['A', 'C'], ['B', 'A'], ['B', 'D'], ['D', 'C']], 'min', 'C', ['A', 'B', 'D'], 1),
  logic('log7', 3, [['A', 'B'], ['C', 'B'], ['B', 'D']], 'min', 'D', ['A', 'B', 'C'], 2),

  verb('ver1', 1, 'anagram', 'CHIEN', 'NICHE', ['CHAIN', 'CHÈRE', 'CHIENS'], 0),
  verb('ver2', 1, 'anagram', 'MARIE', 'AIMER', ['ARMER', 'MIRER', 'REMIS'], 2),
  verb('ver3', 1, 'alpha_first', undefined, 'ABRICOT', ['BANANE', 'CERISE', 'DATTE'], 1),
  verb('ver4', 2, 'alpha_first', undefined, 'MANGUE', ['MELON', 'MÛRE', 'MYRTILLE'], 3),
  verb('ver5', 2, 'alpha_first', undefined, 'SOLEIL', ['SOMMET', 'SOLIDE', 'SOUPE'], 0),
  verb('ver6', 2, 'alpha_last', undefined, 'MERCREDI', ['LUNDI', 'MARDI', 'JEUDI'], 2),
  verb('ver7', 1, 'synonym', 'rapide', 'véloce', ['triste', 'début', 'courage'], 1),
  verb('ver8', 2, 'synonym', 'début', 'commencement', ['gai', 'prompt', 'bravoure'], 0),
  verb('ver9', 2, 'synonym', 'joyeux', 'gai', ['morose', 'départ', 'vaillance'], 3),
  verb('ver10', 3, 'synonym', 'courage', 'vaillance', ['abattu', 'véloce', 'content'], 1),
];
