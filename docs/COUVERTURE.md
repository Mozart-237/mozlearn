# MozLearn — couverture de l’arborescence

Fichier généré par `node scripts/coverage.mjs`. Ne pas éditer à la main : modifier `docs/coverage-status.json`.

Légende : ✅ fait · 🟡 partiel · ⬜ à faire · ⛔ bloqué par le serveur

## Synthèse

| Priorité | Lignes | ✅ | 🟡 | ⬜ |
|---|---|---|---|---|
| P0 | 65 | 29 | 36 | 0 |
| P1 | 126 | 32 | 88 | 6 |
| P2 | 91 | 10 | 51 | 30 |

## 1. Identité & accès


### 1.1 Inscription

- ⛔ Téléphone avec OTP SMS/WhatsApp `P0` — _écran + contrat HTTP prêts et testés ; serveur à construire_
- ⛔ E-mail `P1` — _Écran de connexion par code à 6 chiffres, contrat IdentityTransport + Http ; en simulation le code de test est 000000. Manque le serveur d'envoi._
- ⛔ Réseaux sociaux (Google, Facebook) `P1` — _Boutons, contrat signInSocial et jeton de simulation prêts ; aucun SDK Google/Facebook installé (SocialTokenProvider à brancher) et serveur à construire._
- ⛔ Compte parent/tuteur pour mineurs, consentement parental vérifié `P1` — _Année de naissance, règles protectrices pour mineurs, demande et vérification du code du parent ; envoi réel du message par le serveur à construire._
- ⛔ Comptes institutionnels (écoles, centres de préparation) `P2` — _Rattachement par code (élève/enseignant) local et contrat joinInstitution ; la liste des établissements et la validation du code sont côté serveur._
- ⛔ Code de parrainage à l'inscription `P1` — _Code personnel avec clé de contrôle, saisie du code d'un ami, statut en attente ; confirmation et récompenses côté serveur._
- ✅ Essai en mode invité, sans compte `P1` — _Profil invité local ; la création d'un compte conserve la progression (même identifiant de profil)._

### 1.2 Profil

- ✅ Pays, région, ville `P0` — _écran Profil_
- 🟡 Langue d'interface : FR, EN · AR, PT · langues locales `P0` — _FR EN AR PT + RTL. Cadre des langues locales (manifeste, téléchargement, couverture mesurée, relu/non relu) prêt ; aucune traduction locale fournie ; superposition des textes dans l'interface à brancher (docs/integration/a1.md)._
- ✅ Niveau d'études, série/filière, diplômes `P0` — _écran Profil_
- ✅ Concours visés (plusieurs possibles) et dates d'examen `P0` — _écran Mes concours visés_
- ✅ Contraintes : réseau, appareil, budget data, coupures d'électricité `P1` — _Écran Mes contraintes d'étude : choix et adaptations recommandées expliquées ; les adaptations sont des recommandations, pas encore appliquées par chaque écran._
- ✅ Disponibilité horaire quotidienne `P1` — _daily_minutes_
- ✅ Objectif de score ou de rang `P2` — _Score (barème /10 /20 /100) ou rang, validé et synchronisé ; objectif personnel, aucune statistique inventée._
- ✅ Pseudo et avatar `P2` — _Pseudo contrôlé (pas de numéro ni d'e-mail), 12 avatars intégrés sans image à télécharger._

### 1.3 Sécurité du compte

- ⛔ Récupération par numéro de téléphone `P0` — _même flux OTP ; restauration des données = sync pull côté serveur_
- 🟡 PIN et biométrie `P1` — _PIN 4 à 6 chiffres (empreinte salée, verrouillage progressif) complet ; biométrie = interface seulement (aucun module installé)._
- ⛔ Multi-appareils avec limite de sessions `P1` — _Liste des sessions, limite (3 par défaut, ajustable par le serveur), suggestion de fermeture ; la liste réelle des autres appareils vient du serveur._
- ⛔ Déconnexion à distance `P1` — _Déconnexion d'un appareil ou de tous les autres, détection de la révocation de cet appareil ; en simulation seule la liste locale change._
- 🟡 Détection de comptes partagés ou revendus `P2` — _Alerte locale explicable (appareils multiples, simultanés, alternance, PIN erronés) ; indices et non preuves ; détection de revente ou analyse côté serveur à faire._

### 1.4 Vie privée & consentements

- ✅ CGU et politique de confidentialité en langage simple `P0` — _textes provisoires FR/EN/PT/AR, à faire valider par un juriste_
- ✅ Gestion des consentements (données, notifications, IA) `P0` — _enregistrés ; à appliquer quand notifications/IA existeront_
- ✅ Export et suppression du compte et des données `P0` — _export JSON via partage ; suppression locale + demande serveur mémorisée_

### 1.5 Accessibilité

- 🟡 Lecteur d'écran, grandes polices, contraste élevé, daltonisme `P1` — _Taille du texte, contraste élevé, 3 modes de daltonisme appliqués au thème global ; libellés d'accessibilité sur les écrans du lot et les composants ui ; audit des autres écrans à poursuivre._
- 🟡 Sous-titres des vidéos, transcription des audios `P1` — _Préférences et analyse WebVTT/SRT prêtes ; aucun lecteur vidéo ou audio dans l'application pour l'instant._
- 🟡 Mode dyslexie (police, espacement) `P2` — _Fond adouci et espacement des lettres et des lignes ; pas de police dédiée (aucune police embarquée)._
- 🟡 Langue des signes pour les cours clés `P2` — _Préférence enregistrée ; les vidéos en langue des signes restent à produire._

### 1.6 Appareil partagé

- ✅ Profils rapides sur un même téléphone `P1` — _Création, liste et changement de profil local, chacun avec sa progression._
- ✅ Verrouillage par PIN par profil `P1` — _Le changement vers un profil protégé exige son PIN ; blocage progressif après erreurs._

## 2. Catalogue des concours


### 2.1 Par pays

- 🟡 Pays pilotes d'abord, extension progressive `P0` — _Explorer filtre par pays de résidence ; catalogue réel limité aux concours du recensement 2026-2027 (verified=0)._
- 🟡 Fonction publique, ENA/ENAM, magistrature `P1` — _ENA/ENAM/administration CI, SN, CM, CD, GN, ML, NE : fiches issues du recensement, non validées._
- 🟡 Santé : médecine, infirmiers, sages-femmes `P1` — _FMSB, infirmiers (CM, CI) ; sages-femmes non recensées._
- ✅ Ingénieurs, grandes écoles, polytechniques (ex. ENSPY, ENSPD) `P0` — _ENSPY, ENSPD, Polytechnique, ENSA, CNC, ISE, EAMAC, IAI, ITS... fiches détaillées ; données non validées (verified=0)._
- 🟡 Police, gendarmerie, armée `P1` — _DGSN, EMIA, concours sécurité CI/SN/BJ ; autres pays absents du recensement._
- 🟡 Enseignement : CAPES, instituteurs `P1` — _ENS, CAFOP, FASTEF, CREM ; CAPES nationaux non détaillés._
- 🟡 Bourses et concours internationaux : UA, ONU, BAD `P2` — _BAD-YPP, ONU-YPP, CEDEAO, BCEAO, BEAC ; UA non recensée._

### 2.2 Fiche concours

- 🟡 Conditions, pièces, frais, calendrier `P0` — _Conditions, pièces, calendrier (confirmé/estimation) ; frais publiés seulement pour quelques concours, sinon « non communiqué »._
- 🟡 Programme officiel et coefficients par épreuve `P0` — _Programme complet et coefficients pour ISE CL/AS et ISE Économie uniquement ; ISE Maths et autres concours non intégrés._
- 🟡 Format des épreuves : durée, nombre de questions, barème, points négatifs `P0` — _Durée, barème, points négatifs affichés seulement quand publiés (ISE) ; sinon « barème non communiqué »._
- 🟡 Statistiques : places, candidats, taux de réussite, notes d'admission passées `P1` — _Chiffres publiés du recensement (places, candidats, admis) ; taux de réussite et notes d'admission non communiqués._
- ✅ Alertes d'ouverture des inscriptions `P0` — _Rappels in-app J-30/14/7/3/1/J via reminders/notifications ; pas de notification système (hors périmètre)._
- 🟡 Historique des changements de règlement `P2` — _Journal des changements ISE ; suivi des changements de dates (ex_date_changes) pour tous._

### 2.3 Accompagnement administratif

- ✅ Checklist du dossier avec progression `P1` — _Écran Dossier et jour J, progression persistée._
- ✅ Rappels des dates limites `P0` — _Calendrier intelligent + rappels in-app ; mention confirmée/estimation._
- ✅ Modèles de documents (lettre de motivation, CV, demande) `P2` — _Fourni par le lot l : gabarits vides à compléter, brouillons locaux._
- 🟡 Guide de paiement des frais de concours `P2` — _Fourni par le lot l : étapes génériques et suivi saisi, aucun montant ni numéro fourni._

### 2.4 Veille officielle & anti-arnaque

- 🟡 Annonces vérifiées avec lien vers la source officielle `P1` — _Sources officielles par concours et vérificateur de lien ; pas de flux d'annonces vérifiées par l'équipe._
- 🟡 Alertes sur faux concours et fausses informations `P1` — _Écran d'alertes et conseils anti-arnaque ; contenu éditorial et diffusion serveur à fournir._
- ⛔ Signalement par les utilisateurs `P2` — _Formulaire complet, stockage local et file de synchronisation ; transport en simulation._

### 2.5 Simulateur d'éligibilité

- 🟡 Âge, diplôme, nationalité, filière `P1` — _Critères vérifiés seulement quand publiés ; nationalité traitée via pays éligibles/pays de composition._
- ✅ Recommandation de concours adaptés au profil `P2` — _Recommandation classée par niveau, verdict, popularité, fiabilité des dates._

### 2.6 Comparateur de concours

- 🟡 Difficulté, coefficients, débouchés, coût `P2` — _Coefficients, durée, coût, popularité, candidats/place comparés ; difficulté et débouchés non communiqués dans le recensement._

### 2.7 Préparation du jour J

- 🟡 Centre d'examen et itinéraire `P1` — _Saisie personnelle du centre et de l'itinéraire (local) ; pas de carte ni de liste officielle des centres._
- 🟡 Objets autorisés/interdits et checklist de la veille `P1` — _Checklist de la veille générique ; listes d'objets officielles non communiquées (renvoi à la convocation)._
- ✅ Planning de la dernière semaine `P1` — _Plan J-6 à J généré à partir de la date d'épreuve confirmée._

## 3. Moteur pédagogique


### 3.1 Contenus

- 🟡 Matières — _Écrans de structure par matière (lot l) ; contenus à charger via packs._
- 🟡 Mathématiques : algèbre, analyse, géométrie, probabilités, logique `P0` — _4 thèmes avec cours de démonstration non relus ; programme officiel à fournir_
- 🟡 Physique et chimie `P0` — _2 thèmes de démonstration non relus_
- 🟡 Informatique et culture technologique `P1` — _Écran Matières et programmes : structure, thèmes présents en base, packs listés ; « contenu à charger via packs », aucun contenu inventé (verified = 0)._
- 🟡 Culture générale et actualités `P0` — _1 thème institutions de démonstration, pas d'actualités_
- 🟡 Langues : français, anglais · arabe, portugais `P0` — _français et anglais de démonstration ; arabe et portugais à faire_
- 🟡 Droit, économie, finances publiques `P1` — _Même écran : regroupe droit, droit public, économie, finances publiques ; programme officiel et contenus à charger via packs._
- 🟡 Biologie et sciences de la vie `P1` — _Structure et accès aux packs ; contenu à charger via packs._
- 🟡 Psychotechnique et raisonnement `P1` — _Structure et accès aux packs ; contenu à charger via packs._
- 🟡 Formats — _Écran Formats : ce qui est dans l'application, ce qui vient des packs ; PDF jamais stockés._
- 🟡 Cours texte, fiches, schémas `P0` — _Lecteur LaTeX léger (texte, sections, listes, encadrés, formules, matrices) + lecteur richtext conservé ; schémas = emplacements média de pack (lecture ultérieure). Contenu fourni : 5 leçons d'exemple IA non relues._
- ✅ Formules et rappels de cours en une page `P0` — _fiche de formules par thème_
- 🟡 Flashcards et cartes mentales `P1` — _Flashcards SM-2 et cartes mentales SVG prêtes et testées ; contenu limité au pack d'exemple ISE (IA, non relu)._
- ⛔ Vidéos légères `P1` — _Emplacements média (références à des fichiers de pack) et résolution locale prêts ; lecteur vidéo non installé (pas d'expo-av) et téléchargement des packs au lot h._
- ⛔ Audios et podcasts `P2` — _Référence média kind=audio dans le format de pack ; aucune lecture (paquet audio interdit)._
- 🟡 Annales — _Classement dans l'application (écran Annales) et accès aux packs ; énoncés originaux non stockés._
- ✅ Classement par pays, concours, année, épreuve `P0` — _écran Annales : pays > concours > année > épreuve_
- ✅ Corrigés détaillés en texte `P0` — _corrigé affiché pour chaque question de démonstration_
- ⛔ Corrigés vidéo `P1` — _Format présenté (références dans les packs) ; lecteur vidéo non installé, aucune vidéo lisible._
- 🟡 Statistiques de fréquence des thèmes `P1` — _Agrégation par chapitre depuis l'index d'annales des packs + écran ; seules des données d'exemple fictives existent (aucune statistique réelle)._

### 3.2 Parcours adaptatif

- ✅ Test de positionnement `P1` — _Test d'onboarding (diagnostic) ; /adaptive propose de le refaire ; points faibles mesurés ensuite sur topic_stats._
- ✅ Plan de révision automatique selon la date du concours `P1` — _features/plan/generatePlan.ts ; ajusté par la replanification (/adaptive)._
- ✅ Planning quotidien et hebdomadaire `P1` — _Vue du jour sur l'accueil + planning de la semaine navigable ; /adaptive/week._
- ✅ Répétition espacée `P1` — _SM-2 (carnet d'erreurs) ; chapitres dont la révision est échue listés dans /adaptive (topic_stats.next_review_at)._
- 🟡 Remédiation ciblée sur les points faibles `P1` — _Points faibles classés par maîtrise (min. 3 réponses par thème, sinon aucune conclusion) ; renvoi vers les cours ; pas encore de série d'exercices générée par thème ; /adaptive._
- ✅ Replanification automatique après des jours manqués `P2` — _Tâches manquées réparties sur les jours restants sans dépasser le temps quotidien ni l'épreuve ; /adaptive._

### 3.3 Gamification

- ✅ Séries de jours, points, badges, niveaux `P1` — _XP calculés sur l'activité locale (idempotent), niveaux, série, 11 badges avec confettis ; /gamify, /gamify/badges._
- ⛔ Défis et ligues `P2` — _Défis hebdomadaires locaux prêts ; ligues et classement entre élèves = simulation (MockGamifyTransport, seule la personne apparaît) ; /gamify, /gamify/ranking._
- ⛔ Récompenses réelles (réductions, accès premium) `P2` — _Interface et contrat GET /v1/gamify/rewards prêts ; aucune récompense ni promesse tant que partenaire et serveur n'existent pas ; /gamify/ranking._

### 3.4 Méthodologie

- 🟡 Techniques de mémorisation et de révision `P1` — _4 fiches méthode (rappel actif, espacement, Feynman, cartes mentales) en 4 langues, non relues (reviewed=0), suivi « lu » ; /method._
- 🟡 Gestion du temps en épreuve `P1` — _Fiches + calculateur de temps par question, relecture et repères ; textes non relus ; /method/time._
- 🟡 Stratégie QCM : élimination, gestion des points négatifs `P1` — _Fiches + calculateur d'espérance de gain avec pénalité saisie par la personne ; textes non relus ; /method/qcm._
- 🟡 Méthode de rédaction et de présentation des copies `P2` — _2 fiches générales (structure, présentation) et conseils par type d'épreuve, non relus ; /method._

### 3.5 Carnet d'erreurs & mémos

- ✅ Carnet d'erreurs automatique, relu en répétition espacée `P0` — _table error_notebook, révision espacée, écran Carnet (lot antérieur) ; repris dans la fiche de la veille._
- ✅ Mémo personnel de formules `P1` — _Mémos saisis (titre, formule, note), épinglage, synchro ; /adaptive/memos._
- ✅ Fiche de révision de la veille générée automatiquement `P1` — _Assemblée depuis mémos, points faibles, formules des thèmes faibles, carnet d'erreurs et check-list ; /adaptive/eve._

### 3.6 Outils intégrés

- ✅ Calculatrice scientifique `P1` — _Parseur maison sans eval : + - * / ^ ! %, fonctions trigonométriques (degrés/radians), hyperboliques, ln, log, exp, racines, mémoire MC/M+/M-/MS, ans, historique enregistré ; /tools/calc._
- 🟡 Éditeur d'équations et rendu mathématique `P0` — _Rendu mathématique LaTeX riche (fractions, racines, sommes/intégrales avec bornes, matrices, accents) ; pas d'éditeur de saisie._
- 🟡 Tableau blanc et brouillon `P2` — _Tracé au doigt (react-native-svg), 5 couleurs, 3 épaisseurs, gomme par trait, annuler/rétablir, brouillons enregistrés ; pas d'export image (aucun paquet de partage/capture) ; /tools/board._
- ✅ Tableau périodique, convertisseur d'unités `P2` — _118 éléments (numéro, symbole, nom fr/en, masse, famille ; masse non renseignée pour les éléments superlourds faute de certitude) ; convertisseur de 8 grandeurs à facteurs exacts testés aller-retour ; /tools/periodic, /tools/units._
- 🟡 Dictionnaire et glossaire `P2` — _Glossaire hors ligne de 14 termes de base en 4 langues, marqués Non relu (reviewed = 0) ; pas de dictionnaire de langue complet (pack téléchargeable à prévoir) ; /tools/glossary._

### 3.7 Annotation & recherche

- 🟡 Surlignage, notes, signets `P1` — _Annotations par paragraphe/bloc (surlignage 4 couleurs, notes, signets), table synchronisée ; pas de sélection au caractère près ; leçons LaTeX uniquement._
- ✅ Recherche plein texte dans tous les contenus `P1` — _Index inversé SQL hors-ligne (leçons, flashcards, QCM ; sans accents, préfixes, ET logique), testé sur node:sqlite._

### 3.8 Parcours spéciaux

- 🟡 Plans J-90, J-30, J-7, J-1 `P1` — _Listes de tâches datées depuis la date d'épreuve du concours visé ; modèles généraux non relus ; /adaptive/special._
- 🟡 Mode rattrapage pour démarrage tardif `P1` — _Parcours « rattrapage » (essentiel d'abord) ; modèle général non relu ; /adaptive/special._
- 🟡 Révision éclair avant épreuve `P1` — _Parcours « révision éclair » : fiche, erreurs, QCM, repos ; modèle général non relu ; /adaptive/special._

### 3.9 Mode audio

- ⛔ Lecture vocale des cours `P2` — _Interface SpeechTransport, file de lecture par phrases, vitesse/voix mémorisées, implémentations « indisponible » et « simulation » ; il manque l'adaptateur de synthèse vocale de l'appareil (expo-speech interdit pour l'instant) ; /tools/audio._
- ⬜ Fonctionnement hors ligne `P2`

## 4. Entraînement & évaluation


### 4.1 Exercices

- ✅ QCM, vrai/faux, textes à trous `P0` — _écran Exercices : QCM, choix multiples, vrai/faux, calculs, textes à trous_
- ⬜ Problèmes ouverts, études de cas `P1` — _Hors périmètre d1 (nécessite correction rédigée : lot d2)._
- ✅ Mode chronométré ou libre `P0` — _libre (corrigé immédiat) ou chronométré (corrigé à la fin, fin automatique du temps)_
- ✅ Exercices par chapitre, par difficulté, par concours `P0` — _filtres chapitre, matière, concours, difficulté et fréquence_

### 4.2 Concours blancs

- ✅ Conditions réelles : durée, barème, points négatifs `P1` — _Concours blanc piloté par exam_papers/ex_paper_ext : durée, coefficient, barème, points négatifs, exercice éliminatoire (ex. 10 questions, seuil 6/10, poids 1/5) et épreuve filtrante lus depuis les données ; minuteur horodaté, reprise, correction automatique à l'expiration. Testé sur des épreuves construites et sur la base réelle. Limite : questions tirées de la banque (pas les vrais sujets) ; épreuve sans question non simulée et sortie de la moyenne (admissibilité alors non conclue)._
- ⛔ Sessions nationales planifiées `P1` — _Contrat serveur docs/api/d1.md + interface MockSessionTransport (simulation qui ne renvoie rien, version HTTP prête). Aucune session inventée ; nécessite le serveur._
- 🟡 Classement et rapport individuel `P1` — _Rapport individuel complet (moyenne pondérée, par épreuve, analyse, gain par chapitre) et rang local honnête (percentile seulement à partir de 3 essais précédents sur le même concours). Classement national impossible sans serveur (classement distant prévu dans le contrat)._
- 🟡 Anti-triche : verrouillage, tirage aléatoire des questions `P2` — _Tirage aléatoire reproductible par graine, verrouillage logique du retour (BackHandler + confirmation), sorties de l'application et reculs d'horloge consignés, horloge qui ne recule jamais. Limite : pas de verrouillage système (kiosque/plein écran natif) ni de capture d'écran bloquée._

### 4.3 Épreuves écrites

- 🟡 Dissertation, note de synthèse, résumé `P1` — _Éditeur chronométré (compteur de mots, cible réglable, plan/brouillon, sauvegarde automatique, reprise), soumission, auto-évaluation par grille. Cinq types : dissertation, contraction, culture générale, rédaction administrative, composition ; sujets d'exemple étiquetés « Exemple/Non relu » et sujet libre. Limite : pas de vrais sujets de concours ; la note de synthèse n'a pas de grille dédiée (sujet libre + grille générique)._
- 🟡 Correction IA avec grille et feedback `P1` — _Grille d'auto-évaluation (critères 0-4, pourcentage pondéré, note sur barème SAISI ou chargé d'un pack, jamais supposé). Les grilles génériques sont marquées non officielles/non relues. La correction par IA n'est pas faite par d2 (dépend du lot IA)._
- ⛔ Correction par tuteur `P2` — _Contrat ReviewTransport (docs/api/d2.md) : Mock « simulation » (blocked=true, rien envoyé, aucun retour inventé) et version HTTP prête ; demandes tuteur/pair conservées localement. Nécessite le serveur._
- ⬜ Dépôt de copie manuscrite par photo `P2` — _Aucun paquet caméra/sélecteur d'image autorisé ; à brancher via un adaptateur (demande dans docs/integration/d2.md)._

### 4.4 Épreuves orales

- 🟡 Simulation de jury avec IA vocale `P2` — _Banque de mises en situation d'exemple, préparation + prise de parole minutées, auto-évaluation par grille. Pas d'IA vocale ni de voix de jury (aucun paquet audio, lot IA)._
- ✅ Entretien de motivation `P2` — _Banque de questions d'entretien d'exemple (présentation, forces, projet), minuteur, grille d'auto-évaluation, notes, historique. Contenus marqués Exemple/Non relu._
- ⛔ Enregistrement et analyse : élocution, structure `P2` — _Interface RecorderTransport ; implémentation indisponible, affichée honnêtement (aucun enregistrement, aucune analyse d'élocution simulée). Structure et élocution : auto-évaluation par grille._

### 4.5 Banque de questions

- ✅ Étiquetage par chapitre, difficulté, fréquence au concours `P0` — _Banque filtrable par matière, chapitre, concours, difficulté, fréquence, relecture, statut de qualité, favoris et recherche plein texte._
- 🟡 Calibrage de difficulté sur les résultats réels `P1` — _Difficulté observée calculée sur les essais de l'élève (5 réponses minimum, écart signalé à partir de 2 niveaux). Le calibrage sur l'ensemble des candidats demande le serveur._

### 4.6 Qualité des questions

- ✅ Signalement d'erreur dans une question ou un corrigé `P0` — _Signalement existant (ReportButton) réutilisé dans la banque, les corrections de concours blanc ; liste des signalements dans Qualité des questions._
- ✅ Correction et republication traçables `P1` — _republishQuestion : ancienne version archivée, numéro de version, question remise en relecture, signalements ouverts marqués corrigés, changement synchronisé ; machine d'états draft/in_review/approved/needs_fix/retired. Pas d'écran d'édition côté élève (réservé aux packs/serveur)._

### 4.7 Épreuves spécifiques

- 🟡 Préparation physique (police, armée) `P2` — _Fourni par le lot l : gabarit de suivi saisi par l'utilisateur, aucun barème ni capteur._
- 🟡 Tests psychotechniques chronométrés `P1` — _Moteur QCM chronométré générique (suites, raisonnement logique, calcul rapide, aptitude verbale) avec banque d'exemple de 41 questions étiquetées « Exemple », chaque réponse recalculée par script (différences finies, force brute, évaluation, lexique, tri). Banque restreinte ; questions verbales en français uniquement._
- 🟡 Tests informatiques et logiques `P1` — _Raisonnement logique (relations d'ordre) et suites couverts par le moteur d'aptitude ; pas de tests informatiques (algorithmique, bureautique)._

### 4.8 Simulation de conditions d'examen

- 🟡 Minuteur strict, bruit ambiant, mode plein écran `P2` — _Minuteur strict (sans pause, survit à la veille et au redémarrage), écran d'épreuve épuré à navigation verrouillée. Pas de bruit ambiant (pas de lecteur audio autorisé) ni de plein écran système._

### 4.9 Analyse post-épreuve

- ✅ Temps par question, questions sautées, erreurs d'étourderie `P1` — _Temps par question enregistré, questions sans réponse et repérées, erreurs classées (connaissance, étourderie/précipitation, lenteur) avec le classificateur partagé._
- ✅ Gain potentiel par chapitre `P1` — _Points de moyenne /20 gagnables par chapitre (pondérés par coefficient) + plan de rattrapage persistant à cocher, lié aux exercices et au carnet d'erreurs._

## 5. Intelligence artificielle


### 5.1 Assistant conversationnel

- ⛔ Questions/réponses sur les cours `P1` — _Chat (/ai) : garde-fous, cache, quotas, journal. Sans serveur : repli local honnête (passages cités des leçons/fiches/QCM, libellé « Réponse locale — pas d'IA connectée »). Les réponses rédigées par un modèle exigent POST /v1/ai/chat (docs/api/e.md)._
- ⛔ Explication pas à pas `P1` — _Mode « Pas à pas » : en local, cite l'explication de corrigé déjà en base ; la rédaction pas à pas par modèle passe par le serveur._
- ⛔ Multilingue, texte puis voix `P1` — _Texte fr/en/ar/pt (langue transmise au serveur). Voix : aucun paquet audio autorisé, adaptateur à prévoir (docs/integration/e.md)._
- ⛔ Mode tuteur socratique : guide sans donner la réponse `P2` — _Mode « Tuteur » : sources sans réponse + questions de guidage statiques ; le dialogue socratique généré demande le serveur._
- ⛔ Reformulation à différents niveaux `P2` — _Niveaux simple/standard/avancé transmis au serveur ; en local, refus explicite (pas de reformulation inventée)._

### 5.2 Génération de contenu

- ⛔ Quiz, résumés, fiches personnalisés `P1` — _Modèles de prompts versionnés (QCM, fiches, leçon LaTeX, plan), validation stricte, relecture et publication « Non relu » (/ai/studio). La génération elle-même est côté serveur._
- ⛔ Sujets inédits calibrés sur le concours `P2` — _Chemin d'import validé prêt ; aucune génération locale et aucun calibrage officiel inventé (refus des chiffres de concours)._
- ⛔ Variantes d'exercices à partir d'une erreur `P1` — _Modèle QCM prêt à recevoir passages/erreur ; génération côté serveur._

### 5.3 Analyse prédictive

- 🟡 Probabilité de réussite expliquée `P2` — _Indice de préparation local : 0,6 × précision lissée + 0,4 × régularité (poids réglables), intervalle de Wilson 95 %, seuil minimal de réponses, mention non calibré. Pas une probabilité de réussite au concours._
- 🟡 Détection du risque d'abandon `P2` — _Jours sans activité comparés au rythme habituel (médiane des écarts), seuils réglables ; « inconnu » sans historique._
- 🟡 Optimisation du temps de révision `P2` — _Répartition proportionnelle au besoin (1 - maîtrise) des minutes sur les chapitres les plus faibles ; somme exacte._

### 5.4 Gouvernance IA

- ✅ Validation humaine des contenus générés avant publication `P0` — _Import → file « À relire » → approbation explicite avec chapitre → publication marquée reviewed = 0 / provenance IA ; rejet possible ; audit._
- 🟡 Détection des erreurs et biais `P1` — _Filtre de sortie (consignes divulguées, contenu inapproprié, données personnelles, chiffres officiels non sourcés, source manquante) + signalement « biais ». Pas de détection statistique de biais._
- ✅ Journal des réponses et signalement par l'élève `P1` — _Journal d'audit local, signalement (5 motifs) dédupliqué, file de synchro e_ai_reports ; envoi au serveur à brancher._
- ✅ Garde-fous : refus des sujets hors périmètre, protection des mineurs `P1` — _Filtres d'entrée/sortie testés (injection, données perso masquées, inapproprié, hors-sujet, chiffres officiels → fiches vérifiées b1) ; âge inconnu ou mineur = mode protecteur ; IA serveur coupée sans accord parental._

### 5.5 IA embarquée

- 🟡 Petit modèle hors ligne pour questions simples `P2` — _Aucun modèle embarqué (aucun paquet autorisé) : repli par recherche plein texte locale, sans génération._

### 5.6 Scan par photo

- ⬜ Reconnaissance d'un exercice manuscrit ou imprimé, résolution guidée `P2` — _Aucun paquet caméra/OCR autorisé ; adaptateur à prévoir (docs/integration/e.md)._

### 5.7 Maîtrise des coûts

- 🟡 Quotas par offre, cache de réponses, modèle adapté à la tâche `P0` — _Quotas via consumeQuota/getPlan, limites configurables (valeurs par défaut de démonstration, non officielles), cache à clé normalisée avec durée et taille réglables, repli local si quota épuisé. Le choix du modèle par tâche est côté serveur._

## 6. Suivi & analytique


### 6.1 Tableau de bord apprenant

- ✅ Scores, progression, régularité `P0` — _/analytics : temps d'étude, réponses, précision, jours actifs, séries, courbes SVG décrites en texte, comparaison à soi-même, moyennes des concours blancs ; tout vient des tables locales._
- 🟡 Carte des compétences par chapitre `P1` — _Maîtrise par matière puis chapitre (topic_stats) avec barres de progression ; pas de carte graphique en toile._
- ✅ Typologie des erreurs : étourderie, lacune, gestion du temps `P1` — _Fourni par le lot l : classement étourderie / lacune / gestion du temps depuis les tentatives (features/scoring/errors.ts)._
- ✅ Objectifs et jalons personnels `P1` — _/analytics/goals : objectifs mesurés sur 7 jours (minutes, réponses, jours actifs, précision) ou suivi manuel, jalons cochables, archivage._

### 6.2 Tableau de bord parent/école

- ⛔ Suivi par classe ou cohorte `P2` — _/school/class : suivi collectif agrégé avec seuil d'anonymat (5 élèves) ; chiffres fournis par le serveur, jamais inventés ni individuels._
- 🟡 Rapports hebdomadaires `P2` — _/guardian/shares : rapport des 7 derniers jours calculé sur l'appareil, limité aux catégories partagées ; visible par l'enfant en lecture seule. Pas d'envoi au parent sans serveur._
- ⛔ Devoirs assignés et bulletins `P2` — _Devoirs assignés par classe (/school/class), file d'envoi vers le serveur ; les bulletins par élève ne sont pas produits (minimisation)._

### 6.3 Rapports de comparaison

- ⛔ Position par rapport à la cohorte `P1` — _Exige des données agrégées de cohorte fournies par un serveur ; affiché « Non communiqué »._
- ⛔ Écart avec la moyenne d'admission `P1` — _Exige des moyennes d'admission officielles vérifiées (aucune valeur inventée) ; voir docs/integration/f.md._

### 6.4 Bilans

- ✅ Bilan hebdomadaire et mensuel `P1` — _/analytics/reports : bilans générés localement (texte factuel construit des seuls chiffres de la personne), historique, partage._
- ⛔ Synchronisation d'agenda et widgets `P2` — _Calendrier et widgets natifs : aucun paquet autorisé ; demande dans docs/integration/f.md._

### 6.5 Rapports institutionnels anonymisés pour écoles et ministères P2


## 7. Communauté & tutorat


### 7.1 Social

- 🟡 Groupes par concours, ville, université `P1` — _/community/groups : groupes déclaratifs (concours, ville, université) créés et rejoints localement, synchronisés en file ; non vérifiés, annuaire de groupes à fournir par le serveur._
- ⛔ Forum, questions/réponses, modération `P1` — _/community/forum et /thread : publication, questions, réponses, filtre de contenu, file « à relire », limites de débit, tout testé ; le fil des autres personnes exige le serveur (CommunityTransport, Mock = simulation, aucun faux message)._
- ⛔ Défis entre amis, duels de quiz `P2` — _Exige un serveur temps réel et des comptes appariés ; non simulé._
- ⛔ Salles d'étude virtuelles, Pomodoro collectif `P2` — _Le Pomodoro individuel existe (lot c3) ; la salle collective exige un serveur temps réel._
- ⛔ Binômes de révision `P2` — _Appariement décidé par le serveur ; voir le jumelage déclaratif du mentorat (g2) comme modèle._

### 7.2 Tutorat

- ⛔ Annuaire de tuteurs avec profil, avis, tarif `P2` — _/tutoring/tutors et /tutor : cache de l'annuaire fourni par le serveur (vide en simulation), tarif « Non communiqué » si absent, avis par la personne après séance terminée ; aucun tuteur inventé._
- ⛔ Vérification des tuteurs : diplômes, séance d'essai notée `P2` — _Statut unverified/verified fixé par le serveur uniquement (jamais retenu depuis une simulation, contrainte SQL) ; contrôle des diplômes et séance d'essai notée = back-office._
- ⛔ Réservation de sessions live `P2` — _/tutoring/bookings : demande de créneau, calendrier local sans chevauchement, annulation, séance d'essai ; la confirmation vient du serveur._
- ⛔ Messagerie et partage de fichiers `P2` — _Messages en file d'envoi, filtrés, limités en débit, liés à une séance ; partage de fichiers non fourni (aucun sélecteur de fichiers autorisé), voir docs/integration/g2.md._
- ⛔ Paiement sécurisé avec séquestre, commission, litiges `P2` — _Exige un prestataire de paiement et un serveur ; aucun paiement n'est possible ni simulé._

### 7.3 Classes virtuelles

- ⛔ Cours en direct basse bande passante `P2` — _/tutoring/classroom : interface, préférence audio/texte/vidéo basse qualité, état « non disponible » honnête ; pas de WebRTC._
- ⛔ Replays téléchargeables `P2` — _Prévus comme paquets de contenu téléchargeables ; aucun replay tant que le service n'est pas connecté._

### 7.4 Mentorat par d'anciens admis P2


### 7.5 Sécurité communautaire

- ⛔ Signalement, blocage, modération assistée par IA `P1` — _/community/safety : signalement (file d'envoi), blocage, masquage, file de modération locale, règles de conduite ; la modération assistée par IA exige un serveur (affichée « non disponible »)._
- ✅ Protection des mineurs dans les échanges `P0` — _Pseudonyme obligatoire (jamais le nom réel), aucun message privé avec adultes ou inconnus, messages entre mineurs avec accord parental, rencontres refusées, tutorat et mentorat soumis à l'accord parental ; testé dans tests/wp_g1.mjs et wp_g2.mjs. Le serveur doit refaire ces contrôles._

## 8. Mode faible connectivité


### 8.1 Hors ligne

- ⛔ Téléchargement de packs : cours, annales, quiz `P0` — _Gestionnaire complet et testé (catalogue, estimation, file, progression, intégrité SHA-256, plafond, Wi-Fi seul, LRU, nettoyage confirmé, import c1 après téléchargement) + écrans. Transport Http prêt (docs/api/h.md) mais aucun serveur : le mode simulation fournit des packs factices marqués « Simulation »._
- 🟡 Synchronisation différée des résultats `P0` — _File sync_queue visible (écran d'état, actions bloquées, envoi estimé) et décision pure shouldSyncNow (hors-ligne, Wi-Fi seul, réseau faible) ; son branchement dans sync/autoSync reste à faire (docs/integration/h.md). Aucun lanceur de synchro n'existe encore dans l'application._
- ✅ Reprise des téléchargements interrompus `P0` — _Fichier .part repris à l'octet reçu (Range), fichiers déjà complets non retéléchargés, pause/reprise, redémarrage de l'app (downloading -> en file). Testé avec stockage mémoire ; l'implémentation expo-file-system (API objet File/Directory) n'a pas pu être exécutée dans ce dépôt (aucun node_modules)._
- ✅ Mises à jour différentielles `P1` — _Comparaison de versions + delta par fichier (seuls les fichiers modifiés sont retéléchargés, les disparus supprimés), testé. Pas de delta binaire à l'intérieur d'un fichier._

### 8.2 Optimisation data

- 🟡 Compression adaptative des médias `P1` — _Drapeaux compressUploads / showImages / chunkBytes calculés selon la qualité réseau et le mode données ; la compression effective des images n'est pas implémentée (pas de bibliothèque d'image installée) et aucun média n'existe encore._
- 🟡 Mode données minimales `P0` — _Réglage Désactivé/Auto/Activé, auto sur réseau faible ou facturé, mode résolu par resolveMode (images, animations lourdes, envois différés, taille de bloc). Les écrans des autres lots doivent lire ce mode pour masquer images/animations (demande d'intégration)._
- 🟡 Suivi de la consommation `P1` — _Compteur hebdomadaire (semaine du lundi, UTC) des octets reçus par le gestionnaire de packs et du cache ; estimation, pas le relevé de l'opérateur. Les autres appels réseau (sync, API) ne sont pas encore comptés._

### 8.3 Canaux alternatifs

- ⬜ Rappels et mini-quiz par SMS `P2`
- ⬜ Menus USSD `P2`
- ⬜ Bot WhatsApp `P1`
- ⬜ Points d'accès partenaires : cybercafés, écoles `P2`

### 8.4 Partage hors internet

- ⬜ Bluetooth, Wi-Fi Direct, clé USB, carte SD `P2`

### 8.5 Énergie

- 🟡 Mode économie de batterie `P1` — _Sans expo-battery : réglage manuel + heuristique « session de plus de 2 h » (estimation, pas une mesure). Réduit animations et fréquence de synchro dès que les écrans/autoSync lisent le mode._

### 8.6 Kiosques locaux

- ⬜ Boîtiers serveur hors ligne pour centres sans internet `P2`

## 9. Monétisation & paiements


### 9.1 Offres

- ✅ Gratuit avec limites quotidiennes `P0` — _features/entitlements/api.ts (getPlan, quotaLeft, consumeQuota) ; /payments affiche l'accès courant._
- ⛔ Premium mensuel/annuel `P0` — _Offres via PlanCatalogTransport ou config propriétaire ; aucun prix inventé (« Non communiqué »). Droit accordé seulement sur reçu serveur signé._
- ⛔ Pack concours (accès jusqu'à la date d'examen) `P0` — _Plan exam_pack avec date d'examen fournie par le serveur ; échéance prise du reçu signé._
- ⛔ Abonnements courts : journée, semaine `P1` — _Types day/week gérés comme les autres plans ; prix et durées fournis par le serveur._
- ⛔ Licences B2B/B2G (écoles, centres, ministères) `P2` — _Annoncé comme interface (plans school/family) ; non proposé tant que le serveur ne publie rien. Voir docs/api/i.md._
- ⛔ Essai gratuit sans carte, garantie de remboursement `P1` — _Essai ouvert par un code validé par le serveur ; remboursement : demande locale puis serveur (/payments/history)._

### 9.2 Moyens de paiement

- ⛔ Mobile Money : Orange, MTN, Wave, M-Pesa, Airtel `P0` — _PaymentTransport (initiate/status/cancel) Mock « simulation » + Http ; machine à états, idempotence, reçus de forme vérifiée testés._
- ⛔ Cartes bancaires `P1` — _Même interface PaymentTransport (méthode card) ; aucune donnée de carte n'est saisie ni stockée dans l'app._
- ⛔ Codes prépayés et vouchers vendus en points de vente `P1` — _Méthodes voucher/agent via PaymentTransport ; validation serveur._
- ⛔ Paiement via facture opérateur `P2` — _Méthode operator_bill via PaymentTransport._
- ⛔ Paiement par un tiers (parent, diaspora) `P1` — _payer_kind third_party ; mineur : accord parental a1 vérifié exigé._
- ⛔ Paiement en tranches `P2` — _Dépend d'un contrat serveur/opérateur non défini ; non simulé._

### 9.3 Gestion financière

- ⛔ Tarification locale par pays `P0` — _Catalogue demandé par pays (GET /plans?country=) ; l'app n'applique aucun taux ni conversion._
- ⛔ Remboursements, promotions, parrainage `P1` — _/payments/history (demande), /payments/promo (code validé serveur, parrainage a1 : récompense décidée par le serveur)._
- ⛔ Facturation et conformité fiscale `P1` — _Reçus locaux (forme vérifiée) ; facture/fiscalité émises par le serveur ; mentions légales en brouillon non relu._
- ⛔ Réconciliation Mobile Money et gestion des échecs de transaction `P0` — _reconcileAll : états locaux vs serveur, file hors-ligne, jamais de double octroi (testé)._
- 🟡 Anti-fraude paiement `P1` — _Détection locale simple (échecs répétés, initiations répétées) avec verrouillage temporaire ; l'analyse réelle reste côté serveur._

### 9.4 Accès solidaire

- ⛔ Bourses internes et gratuité sur dossier `P2` — _Décidé par le serveur ; message d'information seulement._
- ⛔ Tarif étudiant et tarif groupe `P2` — _Décidé par le serveur ; aucun tarif calculé dans l'app._

## 10. Back-office & opérations


### 10.1 Gestion des contenus

- 🟡 CMS multilingue `P0` — _Serveur de référence + back-office statique (server/admin) : contenus leçon LaTeX / QCM / annale / programme en fr, en, ar, pt, versionnés, avec validation. Implémentation de référence SQLite, sans éditeur riche ni mémoire de traduction._
- 🟡 Workflow : rédaction → relecture → validation → publication `P0` — _Implémenté et testé (server/tests/cms.test.mjs) : brouillon → relecture par 2 relecteurs distincts (jamais l'auteur) → validation par un éditeur tiers → publication ; blocages licence et sources. Référence mono-instance, sans notifications aux relecteurs._
- 🟡 Versionnage des programmes et des annales `P1` — _Chaque modification crée une version ; restauration ; la version publiée reste en ligne tant qu'une nouvelle n'est pas validée ; versions de packs conservées. Pas de comparaison visuelle entre versions._
- 🟡 Import en masse (LaTeX, PDF, CSV) `P1` — _JSON de pack (mêmes règles que validate-pack) et CSV de QCM, atomique, en brouillon, avec simulation. Pas d'import de fichiers .tex isolés ni de PDF (les annales ne sont pas stockées)._

### 10.2 Gestion des acteurs

- 🟡 Utilisateurs, tuteurs, auteurs, modérateurs `P0` — _Écran Utilisateurs (recherche, suspension, déconnexion forcée, rôles), vérification des tuteurs par un tiers ; coordonnées masquées hors admin. Référence ; pas de gestion fine des équipes ni d'invitation._
- ✅ Rôles et permissions `P0` — _RBAC serveur (learner, author, reviewer, publisher, moderator, support, admin), permissions par route, séparation des tâches, audit chaîné ; testé._
- ⬜ Rémunération des auteurs et tuteurs `P2` — _Non implémenté : nécessite règles de rémunération, contrats et paiement sortant._

### 10.3 Support client

- ⛔ Tickets, chat, WhatsApp `P1` — _Tickets (création idempotente, échanges, statuts, page de statut) réels côté serveur et back-office. Chat en direct et WhatsApp Business : manquent un fournisseur et un canal externe._
- 🟡 Base de connaissances `P1` — _Articles multilingues brouillon/publié, publics via GET /v1/kb, édités dans le back-office ; relecture humaine recommandée, pas de workflow dédié._

### 10.4 Pilotage

- ✅ KPI : rétention, conversion, NPS `P0` — _Calculés à la demande depuis les données réelles du serveur (rétention J+1/7/30 par cohorte, conversion, revenus, NPS, DAU/WAU/MAU) ; « — » quand il n'y a pas de données ; formules publiées dans ARCHITECTURE.md. Les valeurs dépendent d'un usage réel : aucune n'est préremplie._
- 🟡 A/B testing `P1` — _Expériences avec affectation déterministe, expositions et conversions bruts dans le back-office. Pas de test statistique ni de cibles d'audience avancées._
- 🟡 Détection de fraude et d'abus `P1` — _Signaux réels agrégés (429, OTP erronés, rejeu de jeton, signatures de webhook invalides, écarts de paiement) dans l'écran Abus ; règles simples, pas de modèle ni de blocage automatique._
- ✅ Feature flags et déploiements progressifs `P1` — _Flags avec pourcentage déterministe et filtre par pays (GET /v1/flags), édités dans le back-office ; testé. Le branchement dans l'application est décrit dans docs/integration/k.md._

### 10.5 Qualité des contenus

- ✅ Double relecture, score de fiabilité, sources citées `P1` — _Deux relecteurs distincts obligatoires, sources obligatoires à la publication, score calculé de faits vérifiables (formule dans ARCHITECTURE.md ; il mesure la traçabilité, pas l'exactitude)._

### 10.6 Propriété intellectuelle

- ✅ Licences des annales et contenus tiers `P0` — _Registre des licences ; publication d'une annale bloquée sans licence valide ; pack refusé si une licence a expiré ; aucun PDF stocké. L'obtention réelle des licences reste à faire par l'éditeur (COMPLIANCE.md)._
- ⬜ Filigrane et anti-piratage `P2` — _Non implémenté ; les packs premium sont protégés par droit d'accès, sans filigrane._

### 10.7 Modération

- ⛔ Modération IA + humaine, escalade des incidents `P1` — _Modération automatique par règles (coordonnées, liens, mots configurés), signalements, escalade immédiate des cas graves, file humaine et décisions auditées. La partie « IA » de la modération manque d'un fournisseur de modèle._

## 11. Architecture technique


### 11.1 Clients

- ✅ Mobile Flutter ou React Native `P0` — _React Native (Expo) : application des lots a1 à j2._
- ⛔ Version Android allégée pour appareils d'entrée de gamme `P0` — _Stratégie et leviers dans ANDROID_LIGHT.md ; packs, Range, hors-ligne en place. Aucune mesure sur appareil réel : build AAB et tests bas de gamme à réaliser._
- ⛔ PWA et web `P1` — _react-native-web présent, serveur prêt (CORS, Range, back-office web) ; build web non vérifié, expo-sqlite web non validé, pas de manifeste ni de service worker (PWA.md)._

### 11.2 Backend

- ⛔ API Gateway et services : authentification, contenu, évaluation, paiement `P0` — _API REST de référence testée (auth OTP, jetons, sessions, synchro, catalogue, packs, paiements). Reste le déploiement réel derrière une passerelle/TLS et les fournisseurs OTP et Mobile Money._
- ⛔ Notification, analytics, IA `P1` — _Notifications (préférences, heures calmes, plafond) avec envoi en journal ; analytique avec consentement ; relais IA avec quotas/cache. Manquent les fournisseurs push et IA._
- ⛔ Tutorat et temps réel `P2` — _Tutorat (réservations, avis, messages modérés, jumelage, statut vérifié décidé côté serveur) réel ; aucun service temps réel (classroom/status = indisponible)._
- ⛔ Bases : PostgreSQL, Redis, moteur de recherche `P0` — _Implémentation de référence SQLite (node:sqlite) et limiteur en mémoire ; PostgreSQL/Redis/recherche décrits dans ARCHITECTURE.md avec chemin de migration, non déployés._
- ⛔ Stockage objets et CDN avec nœuds africains `P1` — _Packs servis depuis la base avec Range, ETag SHA-256 et Cache-Control ; stockage objets + CDN décrits (ARCHITECTURE.md §5), à déployer._

### 11.3 Données & IA

- ⛔ Entrepôt de données et pipelines `P1` — _Seuls les événements d'analytique et des KPI SQL existent ; l'entrepôt nécessite une infrastructure déployée._
- ⬜ Modèles de recommandation et de notation `P2` — _Non implémenté._
- ⛔ Monitoring des modèles `P2` — _Aucun modèle n'est branché ; le journal IA (statut, cache, fournisseur) prépare le suivi._

### 11.4 Infrastructure

- ⛔ Cloud, CI/CD, conteneurs `P0` — _Dockerfile (node:22-alpine, sans dépendance), docker-compose, workflow GitHub Actions (tests app + serveur + image). Pas d'hébergeur cloud ni de déploiement continu réel._
- ⛔ Supervision, sauvegardes, reprise après sinistre `P0` — _/health, /metrics Prometheus, journaux JSON, sauvegarde VACUUM INTO avec rotation et contrôle d'intégrité testés, procédures dans OPERATIONS.md. Supervision, copie hors site et test de restauration à mettre en place sur l'infrastructure réelle._
- ⛔ Montée en charge pour les pics de la veille de concours `P1` — _Plan (ARCHITECTURE.md §6), script de charge fourni ; aucune capacité mesurée ni architecture multi-instances déployée._

### 11.5 Sécurité & conformité

- ⛔ Chiffrement, audit, gestion des accès `P0` — _HMAC, OTP hachés, refresh à rotation, audit chaîné vérifiable, RBAC, en-têtes de sécurité (SECURITY.md). Chiffrement TLS et du volume, MFA admin et test d'intrusion relèvent de l'exploitation._
- ⛔ Lois sur les données : convention de Malabo, RGPD, lois nationales `P0` — _Cadre et liste de contrôle (COMPLIANCE.md), export et effacement de compte, consentements ; AUCUNE conformité n'est affirmée : avis juridiques par pays requis._
- ⛔ Protection des mineurs `P0` — _Accord parental vérifié côté serveur, âge verrouillé, fonctions sociales/paiement/analytique refusées sans accord, tuteur/mentor adultes ; testé. La preuve d'autorité parentale et la validation juridique par pays restent à établir._

### 11.6 Observabilité : logs, métriques, alertes, traçage P0


### 11.7 Tests : unitaires, charge, accessibilité, appareils bas de gamme P1


### 11.8 Internationalisation : formats de date, arabe (droite à gauche), pluriels, devises P1


### 11.9 Résilience : file d'attente hors ligne, idempotence des paiements, mode dégradé P0


## 12. Notifications & engagement

- ⛔ Canaux : push, SMS, e-mail, WhatsApp (push + WhatsApp) · SMS/e-mail `P0` — _Centre in-app complet ; interface PushTransport (push/sms/email/whatsapp) avec adaptateur indisponible (blocked, simulation) car expo-notifications est absent. Voir docs/api/j.md._
- 🟡 Rappels intelligents selon les habitudes de l'élève `P1` — _Rappels d'étude et de série générés localement depuis la table reminders et user_streaks (jamais de donnée inventée) ; pas d'apprentissage d'habitudes._
- ✅ Rappels des dates limites d'inscription et d'examen `P0` — _Calendrier intelligent + rappels in-app ; mention confirmée/estimation._
- ⛔ Campagnes de réactivation `P1` — _Exige un serveur de campagnes et un consentement ; aucune relance n'est générée côté app._
- ✅ Préférences : plages horaires silencieuses, fréquence `P0` — _/notify/prefs : catégories, heures calmes (y compris à cheval sur minuit), plafond quotidien anti-spam._
- 🟡 Messages de motivation et de félicitation `P2` — _Félicitation sur série réelle (paliers), désactivée par défaut ; aucun faux compteur ni fausse urgence (isHonestCopy)._

## 13. Partenariats & croissance

- ⛔ Institutionnels : ministères, écoles de formation, universités `P1` — _Interface /growth/partners alimentée par data/config/growth.example.json (vide) ; aucun partenaire inventé._
- ⛔ Télécoms : data gratuite (zero-rating), facturation opérateur `P2` — _Nécessite un accord opérateur ; l'écran partenaires l'indique sans offre active._
- ⛔ Éducatifs : centres de préparation, éditeurs, ONG `P1` — _Même interface partenaires (type education), liste fournie par la configuration du propriétaire._
- 🟡 Acquisition : ambassadeurs, parrainage, TikTok/Facebook/WhatsApp `P0` — _Partage du code/lien de parrainage via Share (WhatsApp, Facebook, TikTok, SMS), campagnes et UTM locales ; compteur = partages lancés sur l'appareil, aucune statistique inventée. Lien complet seulement si growth.baseUrl est configurée._
- 🟡 Contenu marketing : conseils gratuits, extraits d'annales, lives de correction `P1` — _Conseils gratuits partageables (texte fixe) ; extraits d'annales et lives non fournis._
- ⛔ Programme d'affiliation pour enseignants et influenceurs `P2` — _Interface partenaires (type affiliate) ; programme indisponible sans serveur._

## 14. Feuille de route

- 🟡 Phase 1 (MVP) : onboarding, annales, QCM, hors ligne, Mobile Money, carnet d'erreurs, tableau de bord de base, rappels — _Listée dans /growth/roadmap (data/config/roadmap.json, priorité P0, sans date) ; l'état des fonctions est suivi par les autres fichiers de couverture._
- 🟡 Phase 2 : parcours adaptatif, concours blancs, assistant IA, veille officielle, bien-être — _Listée dans /growth/roadmap (priorité P1, sans date)._
- 🟡 Phase 3 : tutorat vérifié, oraux, communauté, orientation, scan par photo, analytique avancée — _Listée dans /growth/roadmap (priorité P1, sans date)._
- 🟡 Phase 4 : B2B/B2G, API, SMS/USSD, kiosques hors ligne, alumni, marketplace — _Listée dans /growth/roadmap (priorité P2, sans date)._
- 🟡 Phase 5 : expansion multi-pays, IA embarquée, bourses et financement — _Listée dans /growth/roadmap (priorité P2, sans date)._

## 15. Bien-être & mental

- 🟡 Gestion du stress et de l'anxiété d'examen : respiration, audio guidé `P1` — _Respiration animée (apaisante, carrée) et pause guidée de 5 min ; audio guidé indisponible (aucun paquet audio autorisé)._
- ✅ Sommeil, pauses, limite d'écran, hygiène de révision `P1` — _Journal de sommeil, limite d'étude quotidienne et pause conseillée, conseils d'hygiène (/wellbeing)._
- ✅ Détection de surcharge et conseils adaptés `P2` — _Alertes de surcharge, séances tardives, sommeil court et limite dépassée, calculées uniquement sur les données de la personne._
- ⛔ Orientation vers des ressources d'aide en cas de détresse `P1` — _Repérage sans diagnostic et ressources configurables par pays, vides par défaut (« Cherchez le service d'aide officiel de votre pays ») : aucun numéro n'est inventé ; à fournir et valider par le propriétaire._
- 🟡 Messages de motivation et témoignages d'admis `P1` — _Messages d'encouragement fixes ; témoignages : aucun inventé, état vide tant que des témoignages vérifiés ne sont pas fournis._

## 16. Orientation & carrière

- 🟡 Tests d'intérêts et d'aptitudes `P2` — _Auto-évaluation RIASEC (12 items) + 6 aptitudes, hors-ligne, indicative (non validée psychométriquement) ; /orientation/test._
- 🟡 Fiches métiers : débouchés, salaires, pays `P2` — _Fiches saisies par l'utilisateur (source notée) + 3 exemples descriptifs sans chiffre ; débouchés/salaires « non communiqué » tant que non saisis ; /orientation/careers._
- ✅ Plan B : concours alternatifs si échec `P1` — _Suggestions issues du catalogue local selon le code d'intérêts + suivi statut/date limite ; /orientation/planb._
- ✅ Après admission : intégration, logement, vie d'école `P2` — _Check-list indicative avec échéances et rappel ; /orientation/arrival._

## 17. Après le concours

- ✅ Suivi des résultats, listes d'admis, recours `P1` — _Suivi par concours, statut, date de recours saisie, compte à rebours, rappel (table reminders) ; /after/results._
- ✅ Dossiers post-admission : inscription, pièces, frais `P1` — _Check-list des pièces + suivi des frais saisis (totaux par devise) ; /after/dossier._
- 🟡 Retour d'expérience : ce qui est tombé, conseils `P1` — _Journal privé local + sujets récurrents ; le partage communautaire n'est pas connecté ; /after/feedback._
- ⛔ Réseau des anciens (alumni) et mentorat `P2` — _Carnet de contacts local et relances prêts ; la mise en relation mentor est une simulation (MentorTransport Mock) ; /after/alumni._

## 18. Financement des études

- 🟡 Bourses nationales et internationales, calendrier, dossier `P2` — _Suivi saisi par l'utilisateur, échéances, dossier de pièces, rappel ; aucune bourse préenregistrée (données non inventées) ; /funding/scholarships._
- 🟡 Prêts étudiants et microfinancement `P2` — _Simulateur d'amortissement sur chiffres saisis + questions à poser ; aucune offre ni taux fournis ; /funding/loans._
- 🟡 Aide à la rédaction : lettre de motivation, CV `P2` — _Modèles à crochets, compteur de mots, limite, contrôle des champs restants ; pas de génération IA ; /funding/writing._

## 19. Intégrité académique & sécurité de l'information

- 🟡 Alertes sur fuites de sujets et fausses informations `P1` — _Signalement de fuite + alertes ; détection d'anomalies simple (réponses trop rapides/uniformes) côté application._
- 🟡 Vérification des annonces par source officielle `P1` — _Vérificateur de lien contre les domaines officiels connus ; liste de domaines incomplète (non vérifiée)._
- 🟡 Charte anti-triche et sanctions `P1` — _Charte en projet avec acceptation versionnée, rappel d'intégrité, filigrane, contenu à usage unique ; règles de sanction non définies._

## 20. Logistique & vie quotidienne

- ⛔ Planification des déplacements vers le centre d'examen `P2` — _Heure de départ calculée, budget, check-list, rappel ; l'estimation d'itinéraire cartographique est une simulation (RouteTransport Mock) ; /logistics/travel._
- ⛔ Hébergement près des centres (partenaires) `P2` — _Carnet de pistes et statuts prêts ; recherche de partenaires = simulation sans offre (LodgingPartnerTransport Mock) ; /logistics/lodging._
- ✅ Liste de fournitures et rappels d'équipement `P2` — _Check-list personnalisable + rappel la veille (table reminders) ; /logistics/supplies._

## 21. Espace parents & écoles

- 🟡 Contrôle du temps d'écran, rapports non intrusifs `P2` — _/guardian/screen-time : limite quotidienne, plage de repos, alerte d'inactivité (locales) ; un mineur ne peut pas assouplir une règle du parent. Pas de blocage système ni de notification (paquet absent)._
- ⛔ Dialogue parent-tuteur `P2` — _Exige une messagerie serveur modérée (mineurs) ; non simulé ici._
- ⛔ Gestion de cohortes, devoirs assignés, bulletins `P2` — _Classes avec code (/school), rejoindre par code (/school/join) ; l'appartenance est confirmée seulement par le serveur (SchoolTransport, Mock « simulation »)._

## 22. Support & assistance

- 🟡 Centre d'aide multilingue et tutoriels vidéo courts `P1` — _FAQ hors ligne fr/en/ar/pt avec recherche, marquée « Non relu » ; aucun tutoriel vidéo (pas de lecteur vidéo), état vide honnête._
- ⛔ Hotline vocale et agents de proximité `P2` — _Champs de support_contacts.example.json (vides : « Non communiqué ») ; tickets locaux en file + SupportTransport Mock « simulation », diagnostic d'appareil et rapport de bug anonymisé._
- ⛔ Page de statut du service et communication d'incident `P1` — _/support/status via SupportTransport.fetchStatus ; Mock « simulation » = état inconnu, jamais « opérationnel » inventé._

## 23. Impact & gouvernance

- ⛔ Indicateurs d'impact : taux de réussite des utilisateurs `P1` — _/impact : indicateurs personnels réels ; taux de réussite global « Non communiqué » faute de serveur d'agrégation._
- 🟡 Éthique des données, audit externe, transparence des algorithmes `P2` — _Journal de décisions (ajout seul), registre des consentements, inventaire des données, rapport de transparence local, description des algorithmes ; l'audit externe reste « Non communiqué »._
- ⛔ Rapports pour bailleurs (ONG, fondations) `P2` — _Aucun chiffre d'impact global n'est inventé ; exige des données agrégées serveur (AnalyticsTransport, docs/api/f.md)._

## 24. Écosystème & ouverture

- ⛔ API publique pour écoles et éditeurs `P2` — _Contrat documenté dans docs/api/g3.md ; les clés et l'API sont côté serveur._
- ⛔ Marketplace de contenus avec auteurs rémunérés `P2` — _/ecosystem : interface seulement (cache d'annonces vide) ; aucun auteur, prix ni paiement._
- ⛔ Intégrations : WhatsApp, Google Classroom, LMS institutionnels `P2` — _/ecosystem : webhooks et configuration SSO (OIDC, SAML, LTI) en brouillon local ; connecteurs non branchés (affichés « Non connecté »). Import/export de packs au format PACK_FORMAT._

## 25. Périmètre MVP recommandé (uniquement les P0)

- ⛔ Identité : inscription par téléphone, profil, concours visé, date d'examen, récupération du compte — _OTP téléphone/e-mail, jetons, profil et sessions réels côté serveur ; l'envoi réel des SMS nécessite un fournisseur (OtpSender abstrait, journal en test)._
- ⛔ Catalogue : fiches concours de quelques pays pilotes, alertes de dates — _API catalogue, flux de mises à jour, dates sourcées et validées par une autre personne, signalements. Aucune donnée de concours préremplie : à saisir et vérifier par l'équipe._
- ⛔ Pédagogie : cours et fiches, formules, annales avec corrigés, exercices QCM chronométrés — _Chaîne éditoriale serveur (CMS → packs vérifiés) prête ; le contenu réel et les licences des annales sont à fournir._
- 🟡 Suivi : carnet d'erreurs, scores et progression — _Synchro serveur de la progression et des tentatives avec les règles de conflit ; les écrans sont ceux des autres lots._
- ⛔ Hors ligne : packs téléchargeables, synchronisation différée, mode données minimales — _Prêt côté application ; manque le serveur de packs (stockage + CDN)._
- ⛔ Paiement : Mobile Money, tarification locale, réconciliation — _Plans configurables, webhook signé, réconciliation idempotente, remboursement, jamais d'octroi sans confirmation vérifiée ; il manque l'agrégateur Mobile Money réel et la grille tarifaire locale._
- 🟡 Back-office : CMS, workflow de validation, rôles, KPI — _Back-office web statique complet (CMS, workflow, rôles, KPI, tickets, KB, flags, A/B, modération, abus, audit, packs, paiements) ; référence testée, non déployée._
- ⛔ Technique : application Android allégée, sécurité, sauvegardes, observabilité, résilience — _Sécurité, sauvegardes, observabilité et résilience implémentées côté serveur ; allègement Android non mesuré ; déploiement réel requis._
- ⛔ Légal : CGU, consentements, protection des mineurs, licences des annales — _Mécanismes techniques en place (consentements, mineurs, registre de licences). Les textes juridiques (CGU, confidentialité) et leur validation ne sont pas rédigés ici._

## 26. Risques à surveiller

- 🟡 Périmètre trop large : tenir le MVP aux, ajouter par phases `P0` — _Suivi par priorité dans la couverture et RISKS.md ; discipline de produit à maintenir._
- ⛔ Droits d'auteur des annales : sécuriser les licences avant publication — _Blocage technique de publication sans licence valide ; obtenir les accords est un travail juridique externe._
- ✅ Qualité des contenus : aucune publication sans relecture humaine — _Aucune publication sans deux relectures humaines distinctes et validation d'un tiers ; imposé par le serveur._
- ✅ Coûts IA et data : quotas et cache dès le départ — _Quotas quotidiens, cache, journal sans contenu côté serveur ; packs hors ligne côté application._
- ⛔ Paiements : tests intensifs de réconciliation Mobile Money — _Cas de réconciliation testés avec un fournisseur factice ; tests contre le bac à sable d'un agrégateur réel à faire._
- ⛔ Pics de charge la veille des concours : tests de montée en charge — _Script de charge et plan fournis ; tests sur une préproduction représentative à réaliser._
