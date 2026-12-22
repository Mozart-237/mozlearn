# Risques à surveiller

Reprend la section 26 de `docs/arborescence.md` et indique **ce que le dépôt fait déjà** et **ce qui reste ouvert**. Probabilité (P) et impact (I) : B = bas, M = moyen, É = élevé, estimés, à réévaluer par l'équipe.

| Risque (arborescence 26) | P / I | Mesures en place | Reste ouvert |
|---|---|---|---|
| **Périmètre trop large** : tenir le MVP aux P0, ajouter par phases | É / M | Couverture `docs/COUVERTURE.md` par priorité ; MVP P0 (section 25) ; routes hors MVP non implémentées côté serveur et signalées | Discipline de produit : geler les P1/P2 jusqu'au pilote ; réduire le nombre d'écrans exposés dans la première version |
| **Droits d'auteur des annales** : sécuriser les licences avant publication | É / É | Registre des licences ; **publication bloquée sans licence valide** ; pack refusé si la licence a expiré ; sources obligatoires ; aucun PDF stocké | Obtenir réellement les accords ; veille sur les échéances ; procédure de retrait (`archive`/`withdraw`) à tester |
| **Qualité des contenus** : aucune publication sans relecture humaine | É / É | Workflow rédaction → relecture → validation → publication ; **2 relecteurs distincts**, jamais l'auteur ; versionnage ; score de fiabilité ; contenus IA marqués « non relus » ; LaTeX validé | Recruter des relecteurs compétents par matière ; mesurer le taux d'erreur signalé par les élèves (`/v1/catalog/reports`, signalements de questions) |
| **Coûts IA et data** : quotas et cache dès le départ | M / M | Quota quotidien par utilisateur et par abonnement, cache des questions isolées, journal sans contenu, refus par défaut ; packs hors ligne, Range, reprise | Budget et plafond global au niveau du fournisseur ; mesurer le coût par utilisateur ; stratégie de données allégées (`ANDROID_LIGHT.md`) |
| **Paiements** : tests intensifs de réconciliation Mobile Money | M / É | Webhook signé, idempotence, double octroi impossible, montant vérifié, réconciliation, remboursement, 9 tests dédiés | Tests contre le **bac à sable réel** de chaque agrégateur ; cas d'opérateurs (délais, USSD expiré, doublons) ; supervision des `pending` |
| **Pics de charge la veille des concours** : tests de montée en charge | É / É | Application hors-ligne d'abord, packs en cache/CDN, Range, flags de dégradation, script de charge | **Aucune mesure de capacité réelle** ; migrer PostgreSQL/Redis ; répétition générale avant chaque saison |
| *Protection des mineurs* (transverse) | M / É | Accord parental vérifié côté serveur, pseudonymes serveur, fonctions sociales bloquées | Preuve d'autorité parentale, avis juridique par pays |
| *Sécurité du compte administrateur* | M / É | OTP, RBAC, audit chaîné, séparation des tâches | MFA, restriction réseau, revue des accès trimestrielle |
| *Dépendance à un fournisseur unique* (SMS, paiement) | M / M | Interfaces d'adaptateurs ; OTP e-mail et téléphone | Au moins deux canaux/fournisseurs configurés |
| *SQLite expérimental / mono-écrivain* | M / M | Choix assumé de la référence ; migrations SQL standard | Migration prévue avant l'échelle |
| *Données officielles erronées* (dates de concours) | M / É | Données `verified = 0` par défaut, source obligatoire, validation par une autre personne, historique, signalement par les élèves | Équipe de veille, alertes de changements |
| *Conformité juridique non établie* | É / É | `COMPLIANCE.md` (cadre et liste de contrôle) | Avis juridiques, déclarations, contrats de sous-traitance |
