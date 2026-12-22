# Version web / PWA (arborescence 11.1)

## État réel
Le dépôt contient les briques d'une voie web : `react-native-web` et `react-dom` sont dans `package.json`, `expo-router` gère la navigation web. **Mais aucun build web n'a été produit ni testé dans cet environnement** (pas de réseau, pas de navigateur). Tout ce qui suit est donc une analyse des dépendances, pas un résultat de test. Il n'existe pas non plus de section `web` dans `app.json`, ni de manifeste d'application web ni de service worker.

## Ce qui devrait fonctionner sur le web (à vérifier)
| Domaine | Évaluation | Note |
|---|---|---|
| Composants d'interface (`components/ui`), thème clair/sombre, RTL arabe | Probable | Basés sur React Native : `react-native-web` les traduit ; `flexDirection: 'row'` s'inverse selon la langue |
| Navigation `expo-router` | Probable | Routes basées sur les fichiers de `app/` : URLs web |
| Graphiques et icônes `react-native-svg`, `@expo/vector-icons` | Probable | Support web existant |
| Appels réseau (`integrations/http.ts`, `fetch`) | Oui | Nécessite **CORS** : renseigner `CORS_ORIGINS` côté serveur avec l'origine de la PWA |
| `expo-localization`, `expo-linking`, `async-storage` | Probable | Support web existant (`async-storage` = `localStorage`) |
| `expo-secure-store` (jetons) | **Non supporté sur le web** | Prévoir un repli : jeton en mémoire + cookie `HttpOnly` côté serveur (non implémenté), ou stockage de session accepté avec ses risques XSS |
| `expo-haptics`, `expo-navigation-bar`, barre système | Sans effet | Doivent être ignorés sans erreur sur le web |

## Le point bloquant : la base locale
L'application repose sur `expo-sqlite` (hors-ligne d'abord, synchronisation différée, packs importés en base). Sur le web, `expo-sqlite` s'appuie sur **SQLite compilé en WebAssembly avec persistance dans le navigateur (OPFS / IndexedDB)** : support récent, avec des exigences d'en-têtes (`Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` pour SharedArrayBuffer), des limites de quota de stockage et un comportement variable selon les navigateurs (Safari, mode privé, effacement du stockage par le système). **Statut : non vérifié.** Tant qu'un essai de bout en bout (migrations, import d'un pack de 20 Mo, synchro, reprise après fermeture du navigateur) n'a pas réussi sur les navigateurs ciblés, la PWA doit être considérée comme **non supportée** pour le travail hors ligne.

## Ce qui est supporté aujourd'hui, côté serveur
* Back-office web (`/admin`) : statique, sans dépendance, responsive, clair/sombre, en français, servi par le serveur (CSP stricte).
* API prête pour un client navigateur : CORS à liste blanche, `Range` exposé (`Access-Control-Expose-Headers: Content-Range, Accept-Ranges`), en-têtes de sécurité.
* Packs téléchargeables via `fetch` (Range, SHA-256 vérifiable avec `crypto.subtle`).

## Pour livrer une PWA (liste de travail)
1. Ajouter `"web": { "bundler": "metro", "output": "single" | "static", "favicon": … }` à `app.json` ; `npx expo export -p web` ; servir en HTTPS.
2. Écrire le **manifeste** (`name`, `short_name`, `start_url`, `display: standalone`, icônes 192/512 et maskable, `lang`, `dir`) et un **service worker** : pré-cache de l'enveloppe applicative, stratégie « réseau d'abord » pour l'API, « cache d'abord » pour les packs avec vérification d'intégrité. Aucun n'est écrit.
3. Valider `expo-sqlite` sur web (ci-dessus) ou prévoir un adaptateur de stockage alternatif (IndexedDB) derrière le même dépôt de fonctions `features/*/repository.ts`.
4. Remplacer `expo-secure-store` sur le web (voir tableau).
5. Quotas : demander `navigator.storage.persist()`, afficher l'espace occupé par les packs, gérer l'éviction.
6. Pas de notifications push web tant que l'adaptateur de notifications n'existe pas (`docs/integration/k.md`).
7. Tests : Lighthouse (PWA, accessibilité), navigateurs ciblés (Chrome Android, Safari iOS, Firefox), réseau coupé, appareils bas de gamme.

## Recommandation
Considérer la PWA comme **phase 2–3** (arborescence : P1) : utile pour l'accès sans installation (liens partagés, ordinateurs de cybercafé), mais l'expérience hors-ligne complète reste l'application Android allégée (`ANDROID_LIGHT.md`).
