# MozLearn — couverture de l’arborescence

Fichier généré par `node scripts/coverage.mjs`. Ne pas éditer à la main : modifier `docs/coverage-status.json`.

Légende : ✅ fait · 🟡 partiel · ⬜ à faire · ⛔ bloqué par le serveur

## Synthèse

| Priorité | Lignes | ✅ | 🟡 | ⬜ |
|---|---|---|---|---|
| P0 | 65 | 11 | 14 | 40 |
| P1 | 126 | 4 | 2 | 120 |
| P2 | 91 | 0 | 0 | 91 |

## 1. Identité & accès


### 1.1 Inscription

- ⛔ Téléphone avec OTP SMS/WhatsApp `P0` — _écran + contrat HTTP prêts et testés ; serveur à construire_
- ⬜ E-mail `P1`
- ⬜ Réseaux sociaux (Google, Facebook) `P1`
- ⬜ Compte parent/tuteur pour mineurs, consentement parental vérifié `P1`
- ⬜ Comptes institutionnels (écoles, centres de préparation) `P2`
- ⬜ Code de parrainage à l'inscription `P1`
- ⬜ Essai en mode invité, sans compte `P1`

### 1.2 Profil

- ✅ Pays, région, ville `P0` — _écran Profil_
- 🟡 Langue d'interface : FR, EN · AR, PT · langues locales `P0` — _FR EN AR PT + RTL ; langues locales à faire_
- ✅ Niveau d'études, série/filière, diplômes `P0` — _écran Profil_
- ✅ Concours visés (plusieurs possibles) et dates d'examen `P0` — _écran Mes concours visés_
- ⬜ Contraintes : réseau, appareil, budget data, coupures d'électricité `P1`
- ✅ Disponibilité horaire quotidienne `P1` — _daily_minutes_
- ⬜ Objectif de score ou de rang `P2`
- ⬜ Pseudo et avatar `P2`

### 1.3 Sécurité du compte

- ⛔ Récupération par numéro de téléphone `P0` — _même flux OTP ; restauration des données = sync pull côté serveur_
- ⬜ PIN et biométrie `P1`
- ⬜ Multi-appareils avec limite de sessions `P1`
- ⬜ Déconnexion à distance `P1`
- ⬜ Détection de comptes partagés ou revendus `P2`

### 1.4 Vie privée & consentements

- ✅ CGU et politique de confidentialité en langage simple `P0` — _textes provisoires FR/EN/PT/AR, à faire valider par un juriste_
- ✅ Gestion des consentements (données, notifications, IA) `P0` — _enregistrés ; à appliquer quand notifications/IA existeront_
- ✅ Export et suppression du compte et des données `P0` — _export JSON via partage ; suppression locale + demande serveur mémorisée_

### 1.5 Accessibilité

- ⬜ Lecteur d'écran, grandes polices, contraste élevé, daltonisme `P1`
- ⬜ Sous-titres des vidéos, transcription des audios `P1`
- ⬜ Mode dyslexie (police, espacement) `P2`
- ⬜ Langue des signes pour les cours clés `P2`

### 1.6 Appareil partagé

- ⬜ Profils rapides sur un même téléphone `P1`
- ⬜ Verrouillage par PIN par profil `P1`

## 2. Catalogue des concours


### 2.1 Par pays

- 🟡 Pays pilotes d'abord, extension progressive `P0` — _pays de démonstration ZZ uniquement_
- ⬜ Fonction publique, ENA/ENAM, magistrature `P1`
- ⬜ Santé : médecine, infirmiers, sages-femmes `P1`
- ⬜ Ingénieurs, grandes écoles, polytechniques (ex. ENSPY, ENSPD) `P0`
- ⬜ Police, gendarmerie, armée `P1`
- ⬜ Enseignement : CAPES, instituteurs `P1`
- ⬜ Bourses et concours internationaux : UA, ONU, BAD `P2`

### 2.2 Fiche concours

- ⬜ Conditions, pièces, frais, calendrier `P0`
- ⬜ Programme officiel et coefficients par épreuve `P0`
- ⬜ Format des épreuves : durée, nombre de questions, barème, points négatifs `P0`
- ⬜ Statistiques : places, candidats, taux de réussite, notes d'admission passées `P1`
- ⬜ Alertes d'ouverture des inscriptions `P0`
- ⬜ Historique des changements de règlement `P2`

### 2.3 Accompagnement administratif

- ⬜ Checklist du dossier avec progression `P1`
- ⬜ Rappels des dates limites `P0`
- ⬜ Modèles de documents (lettre de motivation, CV, demande) `P2`
- ⬜ Guide de paiement des frais de concours `P2`

### 2.4 Veille officielle & anti-arnaque

- ⬜ Annonces vérifiées avec lien vers la source officielle `P1`
- ⬜ Alertes sur faux concours et fausses informations `P1`
- ⬜ Signalement par les utilisateurs `P2`

### 2.5 Simulateur d'éligibilité

- ⬜ Âge, diplôme, nationalité, filière `P1`
- ⬜ Recommandation de concours adaptés au profil `P2`

### 2.6 Comparateur de concours

- ⬜ Difficulté, coefficients, débouchés, coût `P2`

### 2.7 Préparation du jour J

- ⬜ Centre d'examen et itinéraire `P1`
- ⬜ Objets autorisés/interdits et checklist de la veille `P1`
- ⬜ Planning de la dernière semaine `P1`

## 3. Moteur pédagogique


### 3.1 Contenus

- ⬜ Matières
- 🟡 Mathématiques : algèbre, analyse, géométrie, probabilités, logique `P0` — _4 thèmes avec cours de démonstration non relus ; programme officiel à fournir_
- 🟡 Physique et chimie `P0` — _2 thèmes de démonstration non relus_
- ⬜ Informatique et culture technologique `P1`
- 🟡 Culture générale et actualités `P0` — _1 thème institutions de démonstration, pas d'actualités_
- 🟡 Langues : français, anglais · arabe, portugais `P0` — _français et anglais de démonstration ; arabe et portugais à faire_
- ⬜ Droit, économie, finances publiques `P1`
- ⬜ Biologie et sciences de la vie `P1`
- ⬜ Psychotechnique et raisonnement `P1`
- ⬜ Formats
- 🟡 Cours texte, fiches, schémas `P0` — _cours texte + formules rendues ; schémas absents_
- ✅ Formules et rappels de cours en une page `P0` — _fiche de formules par thème_
- ⬜ Flashcards et cartes mentales `P1`
- ⬜ Vidéos légères `P1`
- ⬜ Audios et podcasts `P2`
- ⬜ Annales
- ✅ Classement par pays, concours, année, épreuve `P0` — _écran Annales : pays > concours > année > épreuve_
- ✅ Corrigés détaillés en texte `P0` — _corrigé affiché pour chaque question de démonstration_
- ⬜ Corrigés vidéo `P1`
- ⬜ Statistiques de fréquence des thèmes `P1`

### 3.2 Parcours adaptatif

- ✅ Test de positionnement `P1` — _onboarding/diagnostic_
- ✅ Plan de révision automatique selon la date du concours `P1` — _features/plan/generatePlan.ts_
- 🟡 Planning quotidien et hebdomadaire `P1` — _vue du jour sur l'accueil_
- ✅ Répétition espacée `P1` — _SM-2 appliqué au carnet d'erreurs, écran de révision_
- ⬜ Remédiation ciblée sur les points faibles `P1`
- ⬜ Replanification automatique après des jours manqués `P2`

### 3.3 Gamification

- 🟡 Séries de jours, points, badges, niveaux `P1` — _série calculée sur l'accueil_
- ⬜ Défis et ligues `P2`
- ⬜ Récompenses réelles (réductions, accès premium) `P2`

### 3.4 Méthodologie

- ⬜ Techniques de mémorisation et de révision `P1`
- ⬜ Gestion du temps en épreuve `P1`
- ⬜ Stratégie QCM : élimination, gestion des points négatifs `P1`
- ⬜ Méthode de rédaction et de présentation des copies `P2`

### 3.5 Carnet d'erreurs & mémos

- ✅ Carnet d'erreurs automatique, relu en répétition espacée `P0` — _table error_notebook, 4 types d'erreur, révision espacée, écran Carnet_
- ⬜ Mémo personnel de formules `P1`
- ⬜ Fiche de révision de la veille générée automatiquement `P1`

### 3.6 Outils intégrés

- ⬜ Calculatrice scientifique `P1`
- 🟡 Éditeur d'équations et rendu mathématique `P0` — _rendu d'un sous-ensemble LaTeX ; pas d'éditeur de saisie_
- ⬜ Tableau blanc et brouillon `P2`
- ⬜ Tableau périodique, convertisseur d'unités `P2`
- ⬜ Dictionnaire et glossaire `P2`

### 3.7 Annotation & recherche

- ⬜ Surlignage, notes, signets `P1`
- ⬜ Recherche plein texte dans tous les contenus `P1`

### 3.8 Parcours spéciaux

- ⬜ Plans J-90, J-30, J-7, J-1 `P1`
- ⬜ Mode rattrapage pour démarrage tardif `P1`
- ⬜ Révision éclair avant épreuve `P1`

### 3.9 Mode audio

- ⬜ Lecture vocale des cours `P2`
- ⬜ Fonctionnement hors ligne `P2`

## 4. Entraînement & évaluation


### 4.1 Exercices

- 🟡 QCM, vrai/faux, textes à trous `P0` — _moteur de correction prêt, pas d'écran_
- ⬜ Problèmes ouverts, études de cas `P1`
- ⬜ Mode chronométré ou libre `P0`
- ⬜ Exercices par chapitre, par difficulté, par concours `P0`

### 4.2 Concours blancs

- ⬜ Conditions réelles : durée, barème, points négatifs `P1`
- ⬜ Sessions nationales planifiées `P1`
- ⬜ Classement et rapport individuel `P1`
- ⬜ Anti-triche : verrouillage, tirage aléatoire des questions `P2`

### 4.3 Épreuves écrites

- ⬜ Dissertation, note de synthèse, résumé `P1`
- ⬜ Correction IA avec grille et feedback `P1`
- ⬜ Correction par tuteur `P2`
- ⬜ Dépôt de copie manuscrite par photo `P2`

### 4.4 Épreuves orales

- ⬜ Simulation de jury avec IA vocale `P2`
- ⬜ Entretien de motivation `P2`
- ⬜ Enregistrement et analyse : élocution, structure `P2`

### 4.5 Banque de questions

- ⬜ Étiquetage par chapitre, difficulté, fréquence au concours `P0`
- ⬜ Calibrage de difficulté sur les résultats réels `P1`

### 4.6 Qualité des questions

- ⬜ Signalement d'erreur dans une question ou un corrigé `P0`
- ⬜ Correction et republication traçables `P1`

### 4.7 Épreuves spécifiques

- ⬜ Préparation physique (police, armée) `P2`
- ⬜ Tests psychotechniques chronométrés `P1`
- ⬜ Tests informatiques et logiques `P1`

### 4.8 Simulation de conditions d'examen

- ⬜ Minuteur strict, bruit ambiant, mode plein écran `P2`

### 4.9 Analyse post-épreuve

- ⬜ Temps par question, questions sautées, erreurs d'étourderie `P1`
- ⬜ Gain potentiel par chapitre `P1`

## 5. Intelligence artificielle


### 5.1 Assistant conversationnel

- ⬜ Questions/réponses sur les cours `P1`
- ⬜ Explication pas à pas `P1`
- ⬜ Multilingue, texte puis voix `P1`
- ⬜ Mode tuteur socratique : guide sans donner la réponse `P2`
- ⬜ Reformulation à différents niveaux `P2`

### 5.2 Génération de contenu

- ⬜ Quiz, résumés, fiches personnalisés `P1`
- ⬜ Sujets inédits calibrés sur le concours `P2`
- ⬜ Variantes d'exercices à partir d'une erreur `P1`

### 5.3 Analyse prédictive

- ⬜ Probabilité de réussite expliquée `P2`
- ⬜ Détection du risque d'abandon `P2`
- ⬜ Optimisation du temps de révision `P2`

### 5.4 Gouvernance IA

- ⬜ Validation humaine des contenus générés avant publication `P0`
- ⬜ Détection des erreurs et biais `P1`
- ⬜ Journal des réponses et signalement par l'élève `P1`
- ⬜ Garde-fous : refus des sujets hors périmètre, protection des mineurs `P1`

### 5.5 IA embarquée

- ⬜ Petit modèle hors ligne pour questions simples `P2`

### 5.6 Scan par photo

- ⬜ Reconnaissance d'un exercice manuscrit ou imprimé, résolution guidée `P2`

### 5.7 Maîtrise des coûts

- ⬜ Quotas par offre, cache de réponses, modèle adapté à la tâche `P0`

## 6. Suivi & analytique


### 6.1 Tableau de bord apprenant

- 🟡 Scores, progression, régularité `P0` — _série seulement_
- ⬜ Carte des compétences par chapitre `P1`
- ⬜ Typologie des erreurs : étourderie, lacune, gestion du temps `P1`
- ⬜ Objectifs et jalons personnels `P1`

### 6.2 Tableau de bord parent/école

- ⬜ Suivi par classe ou cohorte `P2`
- ⬜ Rapports hebdomadaires `P2`
- ⬜ Devoirs assignés et bulletins `P2`

### 6.3 Rapports de comparaison

- ⬜ Position par rapport à la cohorte `P1`
- ⬜ Écart avec la moyenne d'admission `P1`

### 6.4 Bilans

- ⬜ Bilan hebdomadaire et mensuel `P1`
- ⬜ Synchronisation d'agenda et widgets `P2`

### 6.5 Rapports institutionnels anonymisés pour écoles et ministères P2


## 7. Communauté & tutorat


### 7.1 Social

- ⬜ Groupes par concours, ville, université `P1`
- ⬜ Forum, questions/réponses, modération `P1`
- ⬜ Défis entre amis, duels de quiz `P2`
- ⬜ Salles d'étude virtuelles, Pomodoro collectif `P2`
- ⬜ Binômes de révision `P2`

### 7.2 Tutorat

- ⬜ Annuaire de tuteurs avec profil, avis, tarif `P2`
- ⬜ Vérification des tuteurs : diplômes, séance d'essai notée `P2`
- ⬜ Réservation de sessions live `P2`
- ⬜ Messagerie et partage de fichiers `P2`
- ⬜ Paiement sécurisé avec séquestre, commission, litiges `P2`

### 7.3 Classes virtuelles

- ⬜ Cours en direct basse bande passante `P2`
- ⬜ Replays téléchargeables `P2`

### 7.4 Mentorat par d'anciens admis P2


### 7.5 Sécurité communautaire

- ⬜ Signalement, blocage, modération assistée par IA `P1`
- ⬜ Protection des mineurs dans les échanges `P0`

## 8. Mode faible connectivité


### 8.1 Hors ligne

- 🟡 Téléchargement de packs : cours, annales, quiz `P0` — _tables content_packs/pack_downloads seulement_
- ⛔ Synchronisation différée des résultats `P0` — _moteur prêt ; serveur absent_
- ⬜ Reprise des téléchargements interrompus `P0`
- ⬜ Mises à jour différentielles `P1`

### 8.2 Optimisation data

- ⬜ Compression adaptative des médias `P1`
- ⬜ Mode données minimales `P0`
- ⬜ Suivi de la consommation `P1`

### 8.3 Canaux alternatifs

- ⬜ Rappels et mini-quiz par SMS `P2`
- ⬜ Menus USSD `P2`
- ⬜ Bot WhatsApp `P1`
- ⬜ Points d'accès partenaires : cybercafés, écoles `P2`

### 8.4 Partage hors internet

- ⬜ Bluetooth, Wi-Fi Direct, clé USB, carte SD `P2`

### 8.5 Énergie

- ⬜ Mode économie de batterie `P1`

### 8.6 Kiosques locaux

- ⬜ Boîtiers serveur hors ligne pour centres sans internet `P2`

## 9. Monétisation & paiements


### 9.1 Offres

- ⬜ Gratuit avec limites quotidiennes `P0`
- ⬜ Premium mensuel/annuel `P0`
- ⬜ Pack concours (accès jusqu'à la date d'examen) `P0`
- ⬜ Abonnements courts : journée, semaine `P1`
- ⬜ Licences B2B/B2G (écoles, centres, ministères) `P2`
- ⬜ Essai gratuit sans carte, garantie de remboursement `P1`

### 9.2 Moyens de paiement

- ⬜ Mobile Money : Orange, MTN, Wave, M-Pesa, Airtel `P0`
- ⬜ Cartes bancaires `P1`
- ⬜ Codes prépayés et vouchers vendus en points de vente `P1`
- ⬜ Paiement via facture opérateur `P2`
- ⬜ Paiement par un tiers (parent, diaspora) `P1`
- ⬜ Paiement en tranches `P2`

### 9.3 Gestion financière

- ⬜ Tarification locale par pays `P0`
- ⬜ Remboursements, promotions, parrainage `P1`
- ⬜ Facturation et conformité fiscale `P1`
- ⬜ Réconciliation Mobile Money et gestion des échecs de transaction `P0`
- ⬜ Anti-fraude paiement `P1`

### 9.4 Accès solidaire

- ⬜ Bourses internes et gratuité sur dossier `P2`
- ⬜ Tarif étudiant et tarif groupe `P2`

## 10. Back-office & opérations


### 10.1 Gestion des contenus

- ⬜ CMS multilingue `P0`
- ⬜ Workflow : rédaction → relecture → validation → publication `P0`
- ⬜ Versionnage des programmes et des annales `P1`
- ⬜ Import en masse (LaTeX, PDF, CSV) `P1`

### 10.2 Gestion des acteurs

- ⬜ Utilisateurs, tuteurs, auteurs, modérateurs `P0`
- ⬜ Rôles et permissions `P0`
- ⬜ Rémunération des auteurs et tuteurs `P2`

### 10.3 Support client

- ⬜ Tickets, chat, WhatsApp `P1`
- ⬜ Base de connaissances `P1`

### 10.4 Pilotage

- ⬜ KPI : rétention, conversion, NPS `P0`
- ⬜ A/B testing `P1`
- ⬜ Détection de fraude et d'abus `P1`
- ⬜ Feature flags et déploiements progressifs `P1`

### 10.5 Qualité des contenus

- ⬜ Double relecture, score de fiabilité, sources citées `P1`

### 10.6 Propriété intellectuelle

- ⬜ Licences des annales et contenus tiers `P0`
- ⬜ Filigrane et anti-piratage `P2`

### 10.7 Modération

- ⬜ Modération IA + humaine, escalade des incidents `P1`

## 11. Architecture technique


### 11.1 Clients

- ✅ Mobile Flutter ou React Native `P0` — _Expo / React Native_
- ⬜ Version Android allégée pour appareils d'entrée de gamme `P0`
- ⬜ PWA et web `P1`

### 11.2 Backend

- ⬜ API Gateway et services : authentification, contenu, évaluation, paiement `P0`
- ⬜ Notification, analytics, IA `P1`
- ⬜ Tutorat et temps réel `P2`
- ⬜ Bases : PostgreSQL, Redis, moteur de recherche `P0`
- ⬜ Stockage objets et CDN avec nœuds africains `P1`

### 11.3 Données & IA

- ⬜ Entrepôt de données et pipelines `P1`
- ⬜ Modèles de recommandation et de notation `P2`
- ⬜ Monitoring des modèles `P2`

### 11.4 Infrastructure

- ⬜ Cloud, CI/CD, conteneurs `P0`
- ⬜ Supervision, sauvegardes, reprise après sinistre `P0`
- ⬜ Montée en charge pour les pics de la veille de concours `P1`

### 11.5 Sécurité & conformité

- ⬜ Chiffrement, audit, gestion des accès `P0`
- ⬜ Lois sur les données : convention de Malabo, RGPD, lois nationales `P0`
- ⬜ Protection des mineurs `P0`

### 11.6 Observabilité : logs, métriques, alertes, traçage P0


### 11.7 Tests : unitaires, charge, accessibilité, appareils bas de gamme P1


### 11.8 Internationalisation : formats de date, arabe (droite à gauche), pluriels, devises P1


### 11.9 Résilience : file d'attente hors ligne, idempotence des paiements, mode dégradé P0


## 12. Notifications & engagement

- ⬜ Canaux : push, SMS, e-mail, WhatsApp (push + WhatsApp) · SMS/e-mail `P0`
- ⬜ Rappels intelligents selon les habitudes de l'élève `P1`
- ⬜ Rappels des dates limites d'inscription et d'examen `P0`
- ⬜ Campagnes de réactivation `P1`
- ⬜ Préférences : plages horaires silencieuses, fréquence `P0`
- ⬜ Messages de motivation et de félicitation `P2`

## 13. Partenariats & croissance

- ⬜ Institutionnels : ministères, écoles de formation, universités `P1`
- ⬜ Télécoms : data gratuite (zero-rating), facturation opérateur `P2`
- ⬜ Éducatifs : centres de préparation, éditeurs, ONG `P1`
- ⬜ Acquisition : ambassadeurs, parrainage, TikTok/Facebook/WhatsApp `P0`
- ⬜ Contenu marketing : conseils gratuits, extraits d'annales, lives de correction `P1`
- ⬜ Programme d'affiliation pour enseignants et influenceurs `P2`

## 14. Feuille de route

- ⬜ Phase 1 (MVP) : onboarding, annales, QCM, hors ligne, Mobile Money, carnet d'erreurs, tableau de bord de base, rappels
- ⬜ Phase 2 : parcours adaptatif, concours blancs, assistant IA, veille officielle, bien-être
- ⬜ Phase 3 : tutorat vérifié, oraux, communauté, orientation, scan par photo, analytique avancée
- ⬜ Phase 4 : B2B/B2G, API, SMS/USSD, kiosques hors ligne, alumni, marketplace
- ⬜ Phase 5 : expansion multi-pays, IA embarquée, bourses et financement

## 15. Bien-être & mental

- ⬜ Gestion du stress et de l'anxiété d'examen : respiration, audio guidé `P1`
- ⬜ Sommeil, pauses, limite d'écran, hygiène de révision `P1`
- ⬜ Détection de surcharge et conseils adaptés `P2`
- ⬜ Orientation vers des ressources d'aide en cas de détresse `P1`
- ⬜ Messages de motivation et témoignages d'admis `P1`

## 16. Orientation & carrière

- ⬜ Tests d'intérêts et d'aptitudes `P2`
- ⬜ Fiches métiers : débouchés, salaires, pays `P2`
- ⬜ Plan B : concours alternatifs si échec `P1`
- ⬜ Après admission : intégration, logement, vie d'école `P2`

## 17. Après le concours

- ⬜ Suivi des résultats, listes d'admis, recours `P1`
- ⬜ Dossiers post-admission : inscription, pièces, frais `P1`
- ⬜ Retour d'expérience : ce qui est tombé, conseils `P1`
- ⬜ Réseau des anciens (alumni) et mentorat `P2`

## 18. Financement des études

- ⬜ Bourses nationales et internationales, calendrier, dossier `P2`
- ⬜ Prêts étudiants et microfinancement `P2`
- ⬜ Aide à la rédaction : lettre de motivation, CV `P2`

## 19. Intégrité académique & sécurité de l'information

- ⬜ Alertes sur fuites de sujets et fausses informations `P1`
- ⬜ Vérification des annonces par source officielle `P1`
- ⬜ Charte anti-triche et sanctions `P1`

## 20. Logistique & vie quotidienne

- ⬜ Planification des déplacements vers le centre d'examen `P2`
- ⬜ Hébergement près des centres (partenaires) `P2`
- ⬜ Liste de fournitures et rappels d'équipement `P2`

## 21. Espace parents & écoles

- ⬜ Contrôle du temps d'écran, rapports non intrusifs `P2`
- ⬜ Dialogue parent-tuteur `P2`
- ⬜ Gestion de cohortes, devoirs assignés, bulletins `P2`

## 22. Support & assistance

- ⬜ Centre d'aide multilingue et tutoriels vidéo courts `P1`
- ⬜ Hotline vocale et agents de proximité `P2`
- ⬜ Page de statut du service et communication d'incident `P1`

## 23. Impact & gouvernance

- ⬜ Indicateurs d'impact : taux de réussite des utilisateurs `P1`
- ⬜ Éthique des données, audit externe, transparence des algorithmes `P2`
- ⬜ Rapports pour bailleurs (ONG, fondations) `P2`

## 24. Écosystème & ouverture

- ⬜ API publique pour écoles et éditeurs `P2`
- ⬜ Marketplace de contenus avec auteurs rémunérés `P2`
- ⬜ Intégrations : WhatsApp, Google Classroom, LMS institutionnels `P2`

## 25. Périmètre MVP recommandé (uniquement les P0)

- ⬜ Identité : inscription par téléphone, profil, concours visé, date d'examen, récupération du compte
- ⬜ Catalogue : fiches concours de quelques pays pilotes, alertes de dates
- ⬜ Pédagogie : cours et fiches, formules, annales avec corrigés, exercices QCM chronométrés
- ⬜ Suivi : carnet d'erreurs, scores et progression
- ⬜ Hors ligne : packs téléchargeables, synchronisation différée, mode données minimales
- ⬜ Paiement : Mobile Money, tarification locale, réconciliation
- ⬜ Back-office : CMS, workflow de validation, rôles, KPI
- ⬜ Technique : application Android allégée, sécurité, sauvegardes, observabilité, résilience
- ⬜ Légal : CGU, consentements, protection des mineurs, licences des annales

## 26. Risques à surveiller

- ⬜ Périmètre trop large : tenir le MVP aux, ajouter par phases `P0`
- ⬜ Droits d'auteur des annales : sécuriser les licences avant publication
- ⬜ Qualité des contenus : aucune publication sans relecture humaine
- ⬜ Coûts IA et data : quotas et cache dès le départ
- ⬜ Paiements : tests intensifs de réconciliation Mobile Money
- ⬜ Pics de charge la veille des concours : tests de montée en charge
