# Intégration — lot j

Aucun fichier d'un autre lot n'a été modifié.

1. **Accueil** : afficher un badge de notifications non lues avec `unreadCount(db, userId)` (features/notify/repository) vers `/notify`.
2. **Au démarrage / retour au premier plan** : appeler `generateLocal(db, userId)` (features/notify/repository) pour créer les rappels d'étude et de série dus. Idempotent par jour.
3. **Rappels b1/b2** : ils écrivent déjà dans `reminders`/`notifications` ; le centre les lit sans changement (catégories par `kind`). Pour qu'un rappel de série existe, créer une ligne `reminders` avec `kind='streak'` (par ex. depuis `app/account/study.tsx`).
4. **Notifications système** : quand `expo-notifications` sera ajouté, remplacer `UnavailablePushTransport` par un adaptateur réel (même interface `PushTransport`).
5. **Ressources d'aide** : charger la configuration validée avec `loadHelpConfig(db, parseHelpResources(json))` ; fournir le pays via `useApp().countryId`.
6. **Navigation** : si une route `/wellbeing` ou `/notify` existe ailleurs, la retirer (aucun doublon).
