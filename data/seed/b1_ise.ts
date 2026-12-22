// Lot b1 : fiches de référence ISE (CAPESA). Source : brochures « version mise à jour en octobre 2025 (concours 2026) ».
// Données réelles, verified = 0 jusqu'à validation humaine. Aucun sujet ni corrigé n'est recopié ici.

export const ISE_SOURCE = 'brochure CAPESA, version octobre 2025 (concours 2026)';

export type PaperSeed = {
  key: string;
  subject: string; // code matière (subjects.code)
  name: string;
  coef: number;
  durationMin: number;
  format: 'written' | 'qcm';
  /** bornes officielles de la note (vide = barème non communiqué) */
  maxScore?: number;
  questions?: number;
  negative?: number;
  eliminatory?: boolean;
  /** socle (A à H) proposé pour cette épreuve */
  base: string;
  rule?: { kind: 'eliminatory_part' | 'filter'; threshold: number; scale?: number; weight?: number; note: string };
  note?: string;
};

export type ExamDetail = {
  key: string; // iso:code
  papers: PaperSeed[];
  conditions: string[];
  documents: string[];
  notes: { kind: 'organisation' | 'results' | 'scholarship' | 'training' | 'rule'; text: string }[];
  schools: { code: string; recruits: string }[];
  changes: { year: number; text: string }[];
};

export const SCHOOLS: { code: string; name: string; city: string; iso: string; site: string }[] = [
  { code: 'ENSEA', name: 'École nationale supérieure de statistique et d’économie appliquée (ENSEA)', city: 'Abidjan', iso: 'CI', site: 'www.ensea.ed.ci' },
  { code: 'ISSEA', name: 'Institut sous-régional de statistique et d’économie appliquée (ISSEA)', city: 'Yaoundé', iso: 'CM', site: 'www.issea-cemac.org' },
  { code: 'ENSAE', name: 'École nationale de la statistique et de l’analyse économique Pierre Ndiaye (ENSAE)', city: 'Dakar', iso: 'SN', site: 'www.ensae.sn' },
  { code: 'ENEAM', name: 'École nationale d’économie appliquée et de management (ENEAM)', city: 'Cotonou', iso: 'BJ', site: 'www.eneam.uac.bj' },
];

const DOSSIER =
  'Dossier d’inscription complet et parfaitement renseigné, à déposer au plus tard le 31 janvier au centre d’examen où le candidat passera les épreuves. Il est disponible dans les Directions de la Statistique de la plupart des pays d’Afrique subsaharienne, dans les écoles ou instituts de formation statistique et au CAPESA.';
const ORGA =
  'Concours uniquement écrit. Des centres d’examen sont ouverts dans la plupart des pays d’Afrique subsaharienne. L’avis de concours est diffusé au quatrième trimestre de l’année précédant le concours. Les convocations sont adressées par le responsable du centre d’examen.';
const RESULTS =
  'Les copies sont envoyées au CAPESA qui les corrige. Le jury se réunit au plus tard le 30 juin. Les candidats reçus sont informés par courriel dans la première quinzaine de juillet. Les résultats sont affichés dans les écoles et sur le site du CAPESA au plus tard une semaine après les délibérations. Aucune note n’est communiquée aux candidats.';
const BOURSES =
  'Les lauréats peuvent demander une bourse à leur gouvernement, avec l’appui des Directions nationales de la Statistique ou, par leur intermédiaire, d’autres organismes de coopération multilatéraux ou bilatéraux.';

export const ISE_DETAILS: ExamDetail[] = [
  {
    key: 'INT:ISE-CL-AS',
    papers: [
      { key: 'maths1', subject: 'mathematiques', name: '1ère composition de mathématiques', coef: 30, durationMin: 240, format: 'written', eliminatory: true, base: 'A',
        rule: { kind: 'eliminatory_part', threshold: 6, scale: 10, weight: 0.2,
          note: 'Exercice obligatoire de 10 questions indépendantes notées sur 1 point : une note strictement inférieure à 6 est éliminatoire. Il ne compte que pour un cinquième de la note de cette épreuve (sujets 2025 et 2026).' } },
      { key: 'og', subject: 'culture_generale', name: 'Ordre général', coef: 25, durationMin: 180, format: 'written', base: 'C',
        note: 'Le candidat traite au choix l’un des trois sujets proposés (sujets 2025 et 2026).' },
      { key: 'maths2', subject: 'mathematiques', name: '2ème composition de mathématiques', coef: 30, durationMin: 180, format: 'written', base: 'A',
        note: 'Seules les copies des candidats non éliminés par la première épreuve de mathématiques sont corrigées (remarques du jury 2026).' },
      { key: 'contraction', subject: 'redaction', name: 'Contraction de texte', coef: 15, durationMin: 180, format: 'written', base: 'C',
        note: 'Résumer le texte en un nombre de mots fixé, à 10 % près.' },
    ],
    conditions: [
      'Être titulaire d’un baccalauréat scientifique S, C, D, E, SM ou SE, ou justifier d’une inscription en classe terminale (admission prononcée sous réserve d’obtention du baccalauréat à la fin de l’année scolaire en cours).',
      'Être né après le 31 décembre 2003.',
      'Le nombre maximum de candidats par pays ne peut pas dépasser 100.',
      'ENSAE et ISSEA recrutent des ISE cycle long et des AS ; l’ENSEA recrute uniquement des AS.',
    ],
    documents: [DOSSIER],
    notes: [
      { kind: 'organisation', text: ORGA },
      { kind: 'results', text: RESULTS },
      { kind: 'scholarship', text: BOURSES },
      { kind: 'training', text: 'Les écoles préparent au diplôme d’Ingénieur statisticien économiste (cycle à haut niveau théorique, double formation statistique et économique) et au diplôme d’Analyste statisticien (niveau licence, techniques appliquées de la statistique et de l’économie).' },
    ],
    schools: [
      { code: 'ENSEA', recruits: 'AS' },
      { code: 'ISSEA', recruits: 'ISE cycle long, AS' },
      { code: 'ENSAE', recruits: 'ISE cycle long, AS' },
    ],
    changes: [{ year: 2026, text: 'Le programme de mathématiques a été mis à jour (brochure octobre 2025).' }],
  },
  {
    key: 'INT:ISE-ECO',
    papers: [
      { key: 'og', subject: 'culture_generale', name: 'Ordre général', coef: 15, durationMin: 240, format: 'written', base: 'C',
        note: 'Développement d’un sujet d’ordre général n’impliquant pas la connaissance d’œuvres littéraires déterminées.' },
      { key: 'maths1', subject: 'mathematiques', name: '1ère composition de mathématiques', coef: 30, durationMin: 240, format: 'written', eliminatory: true, base: 'B',
        rule: { kind: 'filter', threshold: 5,
          note: 'Épreuve filtrante : seuls les candidats ayant une note supérieure ou égale à 5 à cette épreuve voient leurs autres épreuves corrigées.' } },
      { key: 'eco', subject: 'economie', name: 'Économie', coef: 30, durationMin: 240, format: 'written', base: 'E' },
      { key: 'maths2', subject: 'mathematiques', name: '2ème composition de mathématiques', coef: 20, durationMin: 180, format: 'written', base: 'B' },
      { key: 'anglais', subject: 'anglais', name: 'Anglais (QCM)', coef: 5, durationMin: 60, format: 'qcm', maxScore: 20, questions: 75, negative: 0, base: 'G',
        note: 'Nouvelle épreuve à partir de la session 2026, identique pour les options économie et mathématiques. Exemple de sujet : 75 questions (vocabulaire 20, grammaire 30, compréhension écrite 25), une seule bonne réponse par question, 1 point par bonne réponse, 0 par mauvaise, note ramenée sur 20, réponses sur une feuille séparée.' },
    ],
    conditions: [
      'Justifier d’une inscription en 3e année de licence dans une faculté de sciences économiques ; les titulaires d’un diplôme d’Ingénieur des travaux statistiques (ITS) ou d’Analyste statisticien (ou en dernière année AS) peuvent aussi se présenter.',
      'L’admission d’un lauréat est soumise à l’obtention, selon le cas, de la licence ou du diplôme ITS ou AS.',
      'Être né après le 31 décembre 1999, sauf les fonctionnaires ou assimilés : ils doivent appartenir aux administrations ou organismes du système statistique national et satisfaire l’âge limite en vigueur dans leur pays.',
      'Aucun candidat ne peut se présenter plus de trois fois au concours ISE (options économie et mathématiques confondues).',
    ],
    documents: [DOSSIER],
    notes: [
      { kind: 'organisation', text: ORGA },
      { kind: 'results', text: RESULTS },
      { kind: 'scholarship', text: BOURSES },
      { kind: 'training', text: 'Les quatre écoles forment en trois ans des ingénieurs statisticiens économistes (information statistique pour la préparation des décisions de nature économique ou sociale).' },
    ],
    schools: [
      { code: 'ENSEA', recruits: 'ISE' }, { code: 'ISSEA', recruits: 'ISE' },
      { code: 'ENSAE', recruits: 'ISE' }, { code: 'ENEAM', recruits: 'ISE' },
    ],
    changes: [
      { year: 2026, text: 'Nouvelle épreuve d’anglais (QCM) à partir de la session 2026, pour les options économie et mathématiques.' },
      { year: 2026, text: 'Les programmes de mathématiques et d’économie ont été mis à jour (brochure octobre 2025).' },
    ],
  },
  {
    key: 'INT:ISE-MATHS',
    papers: [],
    conditions: ['Aucun candidat ne peut se présenter plus de trois fois au concours ISE (options économie et mathématiques confondues).'],
    documents: [],
    notes: [{ kind: 'organisation', text: 'Les écrits ont lieu les mêmes jours que l’option économie (recensement). L’épreuve d’anglais en QCM, nouvelle en 2026, est identique pour les deux options (brochure option économie).' }],
    schools: [
      { code: 'ENSEA', recruits: 'ISE' }, { code: 'ISSEA', recruits: 'ISE' },
      { code: 'ENSAE', recruits: 'ISE' }, { code: 'ENEAM', recruits: 'ISE' },
    ],
    changes: [{ year: 2026, text: 'Nouvelle épreuve d’anglais (QCM) à partir de la session 2026, commune aux options économie et mathématiques.' }],
  },
  {
    key: 'INT:ITS',
    papers: [],
    conditions: [],
    documents: [],
    notes: [],
    schools: [{ code: 'ENSAE', recruits: 'ITS voies A et B' }, { code: 'ISSEA', recruits: 'ITS voies A et B' }, { code: 'ENSEA', recruits: 'ITS voie B (voie A : ENSAE et ISSEA seulement)' }],
    changes: [],
  },
];

export type ProgramSection = { id: string; subject: string; name: string; items: string[] };
const P = (id: string, subject: string, name: string, items: string[]): ProgramSection => ({ id, subject, name, items });

export const PROGRAMS: Record<string, { paperKeys: string[]; sections: ProgramSection[] }> = {
  'INT:ISE-CL-AS': {
    paperKeys: ['maths1', 'maths2'],
    sections: [
      P('cl_m01', 'mathematiques', 'Nombres complexes', [
        'Écriture algébrique ; opérations (somme, produit, quotient) ; nombre conjugué, module, argument',
        'Forme trigonométrique et exponentielle ; représentation dans le plan ; formule de Moivre',
        'Racine carrée d’un nombre complexe ; équations du second degré à coefficients complexes',
        'Racine n-ième d’un nombre complexe, interprétation géométrique']),
      P('cl_m02', 'mathematiques', 'Fonction numérique d’une variable réelle', [
        'Limite d’une fonction (en une valeur, en l’infini), unicité ; opérations sur les limites, formes indéterminées',
        'Limites et comparaison (croissances comparées) ; théorème des gendarmes',
        'Continuité ; image d’un intervalle par une fonction continue ; théorème des valeurs intermédiaires',
        'Dérivée en un point, fonction dérivée ; calcul de dérivées (produit, quotient, composition, fonction réciproque)',
        'Théorème et inégalité des accroissements finis ; dérivée seconde',
        'Étude des variations ; représentation graphique, recherche d’asymptotes']),
      P('cl_m03', 'mathematiques', 'Suites numériques', [
        'Raisonnement par récurrence ; suite monotone, majorée, minorée, bornée',
        'Convergence de suites ; toute suite croissante et majorée de réels admet une limite réelle',
        'Suites arithmétiques et géométriques ; convergence de certaines suites définies par une relation un+1 = f(un)']),
      P('cl_m04', 'mathematiques', 'Intégration', [
        'Intégrale d’une fonction continue sur un segment ; interprétation géométrique pour les fonctions positives',
        'Propriétés algébriques (linéarité, relation de Chasles, encadrements) ; valeur moyenne ; inégalité de la moyenne',
        'Calcul d’intégrales : intégration par parties, changement de variable affine',
        'Notion de primitives ; propriété de la fonction x ↦ ∫ f(t) dt']),
      P('cl_m05', 'mathematiques', 'Exemples de fonctions usuelles', [
        'Fonction puissance x^α (α réel) : dérivée, primitive, représentation graphique',
        'Logarithme népérien : propriétés, graphe, limites en l’infini et en 0 (ln x, ln x / x, x ln x), dérivées ; logarithme en base a',
        'Exponentielle : propriétés, graphe, limites en l’infini et en 0, dérivées',
        'Sinus et cosinus : dérivées, variations, courbes représentatives']),
      P('cl_m06', 'mathematiques', 'Équations différentielles', [
        'Vocabulaire : degré, ordre d’une équation différentielle',
        'Résolution d’équations du type f′ = g',
        'Résolution d’équations du type f′ = αf']),
      P('cl_m07', 'mathematiques', 'Géométrie', [
        'Vecteurs du plan et de l’espace ; translations ; combinaisons linéaires ; bases et repères',
        'Droites de l’espace (vecteurs directeurs, colinéarité) ; plans de l’espace (direction, caractérisation)',
        'Produit scalaire dans le plan et dans l’espace : bilinéarité, symétrie, orthogonalité, base et repère orthonormés, formules de polarisation',
        'Orthogonalité de deux droites, d’un plan et d’une droite ; projeté orthogonal sur une droite, sur un plan',
        'Représentation paramétrique d’une droite ; équation cartésienne d’un plan']),
      P('cl_m08', 'mathematiques', 'Probabilités', [
        'Analyse combinatoire : combinaisons, arrangements, permutations',
        'Expérience aléatoire, évènements, famille complète, évènement contraire, évènements incompatibles ; probabilité ; équiprobabilité',
        'Probabilité conditionnelle ; arbre de probabilités',
        'Variables aléatoires discrètes : loi, fonction de répartition ; espérance, variance, écart-type']),
      P('cl_m09', 'mathematiques', 'Statistique', [
        'Analyse univariée : moyenne, médiane, variance, écart-type, quartiles ; effectif, fréquence',
        'Analyse bivariée : tableau à double entrée, séries marginales',
        'Série statistique double : nuage de points, corrélation, droite des moindres carrés']),
    ],
  },
  'INT:ISE-ECO': {
    paperKeys: ['maths1', 'maths2'],
    sections: [
      P('eco_m01', 'mathematiques', 'Mathématiques – Généralités', [
        'Logique : quantificateurs, implication, réciproque, contraposée, raisonnement par l’absurde',
        'Vocabulaire ensembliste ; lois de Morgan ; ensemble produit ; applications (injective, surjective, bijective)',
        'Nombres entiers et réels ; récurrence ; inégalité triangulaire ; ensemble fini et dénombrement',
        'Nombres complexes : module, argument, formules d’Euler et de Moivre']),
      P('eco_m02', 'mathematiques', 'Mathématiques – Suites et séries de nombres réels', [
        'Suites majorées, minorées, bornées, monotones ; limite, unicité ; encadrement ; relations de comparaison',
        'Suites arithmétiques, géométriques, arithmético-géométriques',
        'Séries à termes positifs ; séries géométriques ; séries de Riemann ; critères de comparaison']),
      P('eco_m03', 'mathematiques', 'Mathématiques – Fonction d’une variable réelle', [
        'Domaine, variations, graphe ; limites, croissances comparées ; continuité, théorème des valeurs intermédiaires',
        'Dérivation ; théorèmes de Rolle et des accroissements finis ; extremums, inflexion, tangente ; dérivées d’ordre supérieur',
        'Fonctions convexes et concaves ; fonctions usuelles (puissance, logarithme, exponentielle, circulaires et réciproques)',
        'Polynômes (racines, multiplicité) ; fonctions rationnelles (éléments simples) ; développements limités, formule de Taylor-Young']),
      P('eco_m04', 'mathematiques', 'Mathématiques – Intégration', [
        'Intégrale sur un segment ; propriétés ; inégalité de la moyenne ; primitives usuelles',
        'Intégration par parties, changement de variable',
        'Intégrale généralisée d’une fonction positive ; intégrales de Riemann ; critères de comparaison']),
      P('eco_m05', 'mathematiques', 'Mathématiques – Fonction de deux variables', [
        'Graphe, lignes de niveau ; dérivées partielles ; théorème de Schwarz',
        'Point critique, extremum local (critère de Monge)']),
      P('eco_m06', 'mathematiques', 'Mathématiques – Équations différentielles', [
        'Équations différentielles linéaires du premier ordre',
        'Équations différentielles linéaires du second ordre à coefficients constants']),
      P('eco_m07', 'mathematiques', 'Mathématiques – Calcul matriciel', [
        'Matrices réelles : somme, produit, transposée, trace ; matrices carrées, diagonales, triangulaires, symétriques',
        'Noyau, image, rang ; inverse par pivot de Gauss ; systèmes linéaires ; déterminants d’ordre 2 et 3',
        'Valeurs propres, vecteurs propres ; diagonalisation']),
      P('eco_m08', 'mathematiques', 'Mathématiques – Espaces vectoriels et applications linéaires', [
        'Espace et sous-espace vectoriels ; somme directe, supplémentaire ; familles libres, génératrices, bases',
        'Applications linéaires : noyau, image, rang, théorème du rang ; matrice dans des bases ; changement de base',
        'Projection sur E parallèlement à F ; symétrie par rapport à E le long de F']),
      P('eco_m09', 'mathematiques', 'Mathématiques – Produit scalaire, orthogonalité', [
        'Produit scalaire et norme dans Rn ; polarisation ; théorème de Pythagore ; Cauchy-Schwarz ; inégalité triangulaire',
        'Familles orthogonales et orthonormées ; orthogonal d’un sous-espace ; projection orthogonale (minimisation de la norme)']),
      P('eco_m10', 'mathematiques', 'Mathématiques – Probabilités et statistique', [
        'Univers, évènements, probabilité conditionnelle, formule de Bayes, probabilités totales, indépendance',
        'Variables aléatoires discrètes et continues : loi, répartition, quantiles ; espérance, variance ; Markov et Bienaymé-Tchebychev ; covariance, corrélation',
        'Lois : Bernoulli, binomiale, géométrique, Poisson, uniforme (ensemble fini, segment), normale, exponentielle',
        'Loi faible des grands nombres ; estimateur d’une proportion ; intervalle de confiance ; régression linéaire simple']),
      P('eco_e01', 'economie', 'Économie A – Formation et répartition du produit national', [
        'A-1 Facteurs de production, population active, capital, accumulation et amortissement',
        'A-2 Types d’entreprises industrielles, agricoles et commerciales ; A-3 formes de la concurrence, concentration',
        'A-4 Consommation et épargne ; A-5 revenus (salaires, profits, intérêt, rente) ; A-6 redistribution',
        'A-7 Croissance économique : mesure, facteurs']),
      P('eco_e02', 'economie', 'Économie B – Mécanismes monétaires et financiers', [
        'B-1 Définition et fonctions de la monnaie ; B-2 création monétaire et ses agents',
        'B-3 Masse monétaire : structure, contreparties ; B-4 contrôle de l’émission monétaire',
        'B-5 Marché monétaire et marché financier ; B-6 politique monétaire et financière']),
      P('eco_e03', 'economie', 'Économie C – Finances publiques', [
        'C-1 Budget de l’État et lois de finances ; C-2 recettes et dépenses publiques',
        'C-3 Politique budgétaire et politique fiscale']),
      P('eco_e04', 'economie', 'Économie D – Économie internationale', [
        'D-1 Mouvements internationaux de marchandises et de capitaux ; D-2 balance des paiements',
        'D-3 Régimes et politique de change ; D-4 problèmes monétaires internationaux, crises de paiement, régulation des marchés financiers']),
      P('eco_e05', 'economie', 'Économie E – Comptabilité nationale', [
        'E-1 Valeur ajoutée et PIB ; E-2 secteurs institutionnels et opérations du TCEI',
        'E-3 Tableau ressources-emplois ; E-4 secteurs institutionnels et opérations du TOF ; E-5 agrégats normalisés']),
      P('eco_e06', 'economie', 'Économie F – Politiques économiques, développement et enjeux globaux', [
        'F-1 Sous-développement et politiques de développement ; F-2 déséquilibres macroéconomiques, stabilisation, ajustement structurel',
        'F-3 Développement, échange international, globalisation financière ; F-4 lutte contre la pauvreté',
        'F-5 Économie du développement : théories et mesures ; F-6 théories de la croissance']),
      P('eco_e07', 'economie', 'Économie G.1 – Analyse microéconomique', [
        'Consommateur : utilité, fonction de demande ; entreprise : fonction de production, productivité marginale, rendements, offre',
        'Équilibre sur un marché ; notions d’équilibre général ; équilibres de court et de long terme',
        'Économie industrielle : théorie de la firme, structures de marché ; notions de théorie des jeux (équilibre de Nash)']),
      P('eco_e08', 'economie', 'Économie G.2 – Analyse macroéconomique', [
        'Comportement des agents : consommation, épargne, investissement, demande et offre de monnaie',
        'Approche macroéconomique classique ; analyse keynésienne']),
      P('eco_e09', 'economie', 'Économie H – Principaux courants de la pensée économique depuis le XVIIIe siècle', [
        'Courants de la pensée économique depuis le XVIIIe siècle']),
      P('eco_a01', 'anglais', 'Anglais (QCM) – Vocabulaire', ['20 questions : compléter la phrase avec le meilleur choix (exemple de sujet de la brochure)']),
      P('eco_a02', 'anglais', 'Anglais (QCM) – Grammaire', ['30 questions (exemple de sujet de la brochure)']),
      P('eco_a03', 'anglais', 'Anglais (QCM) – Compréhension écrite', ['25 questions (exemple de sujet de la brochure)']),
    ],
  },
};

export const ISE_BIBLIOGRAPHY: string[] = [
  'Macroéconomie : O. Blanchard et D. Cohen (Pearson, 4e éd.) ; M. Burda et C. Wyplosz (De Boeck, 4e éd.)',
  'Microéconomie : P. Picard, Éléments de microéconomie 1 (Montchrestien, 6e éd.) ; H. R. Varian, Introduction à la microéconomie (De Boeck, 5e éd.)',
  'Économie internationale : P. Krugman et M. Obstfeld (De Boeck, 4e éd.) ; M. Rainelli, La nouvelle théorie du commerce international (La Découverte, 3e éd.) ; J. de Melo et J.-M. Grether, Commerce international (De Boeck)',
  'Revues : Alternatives économiques, Problèmes économiques, Finances et Développement (FMI)',
];
