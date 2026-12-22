// Lot b1 : fiches méthode tirées des « Remarques et recommandations du jury » ISE cycle long / AS, session 2026
// (8 pages). Paraphrase fidèle, sans retranscrire de sujet ni de corrigé.
export type MethodCard = { id: string; exam: string; paper: string; title: string; points: string[] };
export const METHOD_SOURCE = 'Remarques et recommandations du jury, ISE cycle long / AS, session 2026';

export const METHOD_CARDS: MethodCard[] = [
  { id: 'm1_presentation', exam: 'INT:ISE-CL-AS', paper: 'maths1', title: 'Maths 1 : soigner la présentation avant le fond',
    points: [
      'Le jury juge la rédaction et la présentation « alarmantes » : beaucoup de copies sont difficilement lisibles, et aucun point n’est attribué à une réponse illisible.',
      'Commencer par l’exercice 1 (il est corrigé en premier) et ranger les copies dans le bon ordre.',
      'Commencer chaque exercice en haut d’une feuille, voire sur une nouvelle copie, plutôt qu’en bas de page.',
      'Mettre les résultats en évidence (soulignés ou encadrés) : ce n’est pas au correcteur de trier les arguments.',
      'Quand on invoque un théorème (valeurs intermédiaires, limite monotone, théorème fondamental de l’analyse…), indiquer et vérifier ses hypothèses.'] },
  { id: 'm1_exo1', exam: 'INT:ISE-CL-AS', paper: 'maths1', title: 'Maths 1 : l’exercice 1 éliminatoire',
    points: [
      'Une note inférieure à 6 à l’exercice 1 est éliminatoire ; il compte pour 20 % de la note de l’épreuve.',
      'Il est standard et calqué sur ceux des années précédentes : le soigner et mettre les réponses en évidence.',
      'Intégrale : énoncer le théorème fondamental de l’analyse ; une approximation numérique donnée à la calculatrice n’est pas prise en compte.',
      'Équation du second degré : vérifier que l’équation est bien de degré 2, calculer le discriminant et résoudre l’inéquation demandée (pas seulement l’égalité) ; ne pas traiter des cas non demandés. Le jury attend une maîtrise parfaite des polynômes du second degré (racines, signe, extremum, graphe).',
      'Asymptote oblique : chercher a et b tels que f(x) − (ax + b) tend vers 0 ; la limite de f(x)/x seule ne suffit pas, et après une division euclidienne il faut conclure par la limite.',
      'Limites : invoquer les théorèmes sur somme, produit et quotient ; citer les croissances comparées pour lever une forme indéterminée ; ne pas écrire « lim » au début du calcul ; ne pas confondre (ln x)² et 2 ln x.',
      'Dérivées, dénombrement, équations différentielles, complexes : laisser la trace des calculs, simplifier le résultat, justifier. Pour z⁵ = z², écrire des équivalences correctes (factoriser puis conclure) et connaître les racines cubiques de l’unité.'] },
  { id: 'm1_autres', exam: 'INT:ISE-CL-AS', paper: 'maths1', title: 'Maths 1 : les exercices suivants',
    points: [
      'Probabilités conditionnelles : faire un arbre pour comprendre l’énoncé ; quand on demande de redémontrer une formule de cours, on ne peut pas l’invoquer.',
      'Nombres complexes en géométrie : une écriture comme la racine carrée d’un nombre négatif n’a pas de sens ; un quadrilatère avec un angle droit n’est pas forcément un rectangle.',
      'Fonction définie par une intégrale : prouver que l’intégrande est bien défini, invoquer le théorème fondamental de l’analyse pour la dérivabilité, penser à changer les bornes lors d’un changement de variable.',
      'Théorème des valeurs intermédiaires version strictement monotone : la stricte croissance donne la bijection, la continuité donne un intervalle (TVI), les limites aux bornes donnent la forme de l’intervalle.',
      'Suite définie implicitement : ne pas paraphraser l’énoncé, vérifier qu’une fonction est dérivable avant de la dériver, citer le théorème de la limite monotone, ne pas confondre avec une suite un+1 = f(un).',
      'Fonction de deux variables : vérifier qu’un minorant trouvé est bien atteint pour conclure à un minimum.'] },
  { id: 'm2_conseils', exam: 'INT:ISE-CL-AS', paper: 'maths2', title: 'Maths 2 : conseils du jury',
    points: [
      'Seules les copies des candidats non éliminés par la première épreuve de mathématiques sont corrigées.',
      'Six exercices indépendants : analyse (étude de fonctions, calcul intégral, suites), nombres complexes, probabilités.',
      'Bien lire l’énoncé (par exemple, dresser le tableau de variations de la fonction demandée et non d’une autre) et justifier le signe d’une fonction avant de calculer une aire par une intégrale.',
      'Penser au changement de variable qui donne rapidement le résultat ; soigner l’argument principal et la rigueur de l’ensemble solution en forme exponentielle ou trigonométrique.',
      'Probabilités totales : traduire correctement l’énoncé ; montrer qu’une suite est géométrique pour déterminer sa limite ; ne pas résoudre ce qui n’est pas demandé.',
      'Raisonnement par récurrence : le rédiger complètement ; justifier chaque résultat.'] },
  { id: 'og_choix', exam: 'INT:ISE-CL-AS', paper: 'og', title: 'Ordre général : choisir son sujet',
    points: [
      'Ne pas se précipiter : lire plusieurs fois les trois sujets avant de choisir celui pour lequel on a assez d’éléments.',
      'Lister ses idées et arguments sur un brouillon, puis les organiser en un plan ; si les idées manquent, changer de sujet.',
      'Ne pas se laisser séduire par un sujet d’apparence facile : il peut cacher des aspects non anticipés.',
      'Même avec peu d’arguments, un plan clair montre que l’on sait organiser sa pensée : on juge les connaissances et la capacité à organiser son propos.'] },
  { id: 'og_forme', exam: 'INT:ISE-CL-AS', paper: 'og', title: 'Ordre général : structure et rédaction',
    points: [
      'Annoncer un plan dans l’introduction et le suivre vraiment ; soigner les transitions ; une conclusion qui répond aux questions de l’introduction, avec une ouverture bienvenue si elle s’articule avec le sujet.',
      'La longueur n’est pas un gage de qualité : une copie d’une copie double et quelque, claire et limpide, vaut mieux qu’une copie qui traîne en longueur.',
      'Rédiger : éviter la juxtaposition d’idées par tirets et ne pas faire apparaître les têtes de chapitres ou de parties ; si le développement est bien organisé, le plan apparaît naturellement.',
      'Maîtriser la ponctuation (phrases trop longues), les accents, l’orthographe, les acronymes (ONU, Banque mondiale, OTAN, UE) et éviter les anglicismes.',
      'Jamais d’expressions grossières ni de propos caricaturaux sur des populations.'] },
  { id: 'og_discuter', exam: 'INT:ISE-CL-AS', paper: 'og', title: 'Ordre général : discuter plutôt que trancher',
    points: [
      'Un sujet du type « pensez-vous que… ? » n’invite pas à répondre « oui ou non, je pense que… » : il demande une analyse rythmée entre thèse, antithèse et synthèse (si le plan est en trois parties).',
      'Un traitement partiel, sur un seul volet, sans discuter tous les aspects, ne peut pas obtenir une note correcte : discuter dans un sens et dans l’autre, puis émettre un éventuel avis bâti sur les arguments.',
      'Éviter les longs rappels historiques ou descriptifs au détriment du cœur du sujet ; privilégier des propositions précises et organisées quand le sujet demande des mesures.',
      'Ne pas centrer toute la copie sur un événement d’actualité ou une personnalité : replacer le sujet dans un contexte plus large et plus long.'] },
  { id: 'ct_consignes', exam: 'INT:ISE-CL-AS', paper: 'contraction', title: 'Contraction de texte : consignes et contenu',
    points: [
      'Suivre la consigne : ne pas ajouter un thème de discussion non demandé ; le temps gagné sert mieux à relire.',
      'Conserver les repères nominatifs (auteurs, études) quand la question le demande, au lieu de ne donner que les résultats.',
      'Traiter l’ensemble du texte en équilibrant les deux parties ; éviter les contresens sur les notions centrales.'] },
  { id: 'ct_mots', exam: 'INT:ISE-CL-AS', paper: 'contraction', title: 'Contraction de texte : nombre de mots et langue',
    points: [
      'Toujours indiquer le nombre de mots ; mieux vaut annoncer le nombre réel, même hors de la jauge, que donner l’impression de tromper le correcteur.',
      'Vérifier l’orthographe des mots repris du texte d’origine ; majuscule aux noms propres (nom complet, pas seulement le prénom).',
      'Attention aux mots invariables, aux terminaisons phonétiques, à la concordance des temps dans une même phrase et à la conjugaison de « mettre ».',
      'Se relire pour corriger mots oubliés, phrases incorrectes et fautes.'] },
];
