# Feuille de route

Reprend la section 14 de `docs/arborescence.md` et l'état réel du dépôt. Les colonnes « Fait » et « Manque » décrivent l'implémentation actuelle (application + serveur de référence) ; elles sont mises à jour avec `docs/COUVERTURE.md`. Aucune date n'est promise : elles dépendent des fournisseurs, des licences et de l'équipe.

| Phase | Contenu visé (arborescence 14) | Fait | Manque pour livrer |
|---|---|---|---|
| **1 — MVP** | Onboarding, annales, QCM, hors ligne, Mobile Money, carnet d'erreurs, tableau de bord de base, rappels | Application complète en local (lots a1–j2) ; serveur de référence : auth, synchro, catalogue, packs, paiements (webhook, réconciliation), CMS, back-office, KPI | Fournisseurs réels (OTP, Mobile Money), contenu **sous licence**, relecture humaine, hébergement, build Android allégé validé sur appareils bas de gamme, textes juridiques |
| **2** | Parcours adaptatif, concours blancs, assistant IA, veille officielle, bien-être | Parcours, assistant IA (interface + relais serveur, refus par défaut), bien-être côté application | Modèle IA branché et évalué, concours blancs serveur (d1), veille officielle éditorialisée, ressources d'aide **validées par une personne** |
| **3** | Tutorat vérifié, oraux, communauté, orientation, scan par photo, analytique avancée | Communauté, tutorat (réservation, avis, vérification serveur), orientation, analytique avec consentement | Équipe de modération, vérification d'identité des tuteurs, temps réel, entrepôt de données pour l'analytique avancée |
| **4** | B2B/B2G, API, SMS/USSD, kiosques hors ligne, alumni, marketplace | Classes, parents, rôles école ; interfaces partenaires/marketplace (sans serveur) | Contrats institutionnels, SSO/LTI, passerelle USSD/SMS, mode kiosque, API publique documentée |
| **5** | Expansion multi-pays, IA embarquée, bourses et financement | Catalogue multi-pays, langues fr/en/ar/pt | Instruction juridique par pays, devises/opérateurs, modèles embarqués, partenariats de financement |

## Prochaines étapes concrètes (ordre de valeur)
1. Brancher OTP + un agrégateur Mobile Money en bac à sable ; exécuter la liste de `DEPLOYMENT.md` §5.
2. Réconcilier les contrats app/serveur restants (`docs/integration/k.md` : transport de synchro HTTP, rafraîchissement de jeton, notifications push).
3. Passer SQLite → PostgreSQL + Redis avant le premier pic de concours (`ARCHITECTURE.md`).
4. Constituer le corpus pilote : pays pilotes, licences d'annales, 2 relecteurs par matière.
5. Test de charge d'une préproduction, test d'intrusion, essai de restauration.
6. Lancement pilote restreint (un concours, un pays), mesure réelle de rétention/conversion/NPS via le back-office, puis élargissement par phase.
