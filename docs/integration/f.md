# Demandes d'intégration — lot f

1. **Statistiques de cohorte / moyenne d'admission (6.3)** : endpoint serveur et données officielles vérifiées (`verified = 1`) ; l'app affiche « Non communiqué » sans cela.
2. **Agenda et widgets (6.4)** : aucun paquet de calendrier ou widget autorisé ; demander un adaptateur natif partagé.
3. **Partage / export** : le lot utilise `Share` de react-native (texte JSON/CSV/rapport). Un adaptateur de fichier partagé serait préférable pour de gros exports.
4. **Appel de `track()`** : les autres lots peuvent appeler `track(db, 'feature_used', { feature: 'mock' })` (`features/analytics/events.ts`) ; sans consentement l'appel ne fait rien.
5. **Transport** : `pickTransport()` choisit HTTP si un backend est configuré ; un envoi périodique en arrière-plan (au retour du réseau) est à brancher dans la synchro (lot a1/h) via `flush`.
6. **Onglet Progression** (`app/(tabs)/progress.tsx`, lot socle) : y ajouter un lien vers `/analytics` (aujourd'hui accessible via le hub).
7. **Registre des consentements** : afficher aussi ceux du lot a1 (parental) ; actuellement seules deux finalités du lot f y figurent.
8. **Effacement RGPD** : `userTables` du lot f couvre goals, milestones, reports, events, consents, decisions ; `f_anon_id` (app_settings) devrait être supprimé par le socle.
