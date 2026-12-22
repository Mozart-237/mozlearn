# Demandes d'intégration du lot h (fichiers partagés, à faire par le propriétaire du fichier)

1. **sync/autoSync.ts / lanceur de synchro** (aucun appelant de `runSync` n'existe encore) : avant chaque `run()`, appeler
   `shouldSyncNow({ pending: countPending(db), online, unmetered, quality, syncWifiOnly, deferUploads })` de `features/offline/mode.ts`
   (réseau via `features/offline/network.ts`, réglages via `loadSettings`, mode via `resolveMode`) ; utiliser `mode.syncIntervalMs` comme période
   au lieu de 5 min fixes. Une synchro demandée par l'utilisateur passe `manual: true`.
2. **Mode données minimales** : les écrans qui affichent des images/animations lourdes (leçons, accueil) doivent lire `resolveMode(...)`
   (`showImages`, `heavyAnimations`) ; idéal : un petit contexte `useAppMode()` dans `state/AppContext.tsx` alimenté par `features/offline/*`.
3. **Compteur de données** : appeler `recordUsage(db, down, up)` (`features/packs/repository.ts`) depuis `integrations/http.ts` (`apiFetch`) et le client de synchro.
4. **Démarrage** : appeler `createPackManager(db).recoverInterrupted()` une fois l'app prête (déjà fait à l'ouverture de l'écran Téléchargements).
5. **Formatage** : remplacer les formats de date/devise/nombre en dur par `features/offline/format.ts` (`formatNumber`, `formatCurrency`, `formatDate`, `formatBytes`).
6. **Navigation** : aucune ; les routes `/offline/downloads`, `/offline/data`, `/offline/sync`, `/packs/[id]` sont listées dans le hub « Plus ».
7. **c1** : `features/packs/runtime.ts` importe `importPack` de `features/study/packImport.ts` (déjà livré). La suppression d'un pack n'efface pas les leçons déjà importées en base (hook `onPackRemoved` disponible).
