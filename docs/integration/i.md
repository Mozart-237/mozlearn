# Intégration — lot i

Aucun fichier existant n'a été modifié, hormis `features/entitlements/api.ts` (propriété du lot i, ajouts rétrocompatibles : `getEntitlementInfo`, `expireEntitlements`).

1. **Écran Premium existant** : il n'existe pas de route `app/premium*` dans ce dépôt ; l'écran des offres est `/payments`. Si un écran Premium est ajouté ailleurs, remplacer ses prix/boutons par un lien vers `/payments`.
2. **Au démarrage** (dans `state/AppContext.tsx` ou un hook d'accueil) : appeler `reconcileAll(db, userId, createPaymentTransport())` (features/payments/repository) quand le réseau revient, pour vider la file hors-ligne et expirer les droits.
3. **Rappels d'expiration** : `expiryReminder(validUntil, now)` (features/payments/logic) renvoie `soon`/`today`/`expired` ; à afficher sur l'accueil (bandeau) et à envoyer via l'adaptateur de notifications du lot concerné.
4. **Quotas** : remplacer tout test « est premium » par `getPlan` (déjà le point d'entrée unique).
5. **Mineurs** : l'achat exige `guardianStatusOf = 'verified'` (a1). Brancher « Gérer l'accord parental » vers l'écran a1 si la route diffère de `/account`.
6. **Config propriétaire** : charger `data/config/plans.example.json` copié/rempli via `loadOwnerConfig(db, json)` si aucun serveur n'est disponible.
