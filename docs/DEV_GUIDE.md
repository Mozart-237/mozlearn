# MozLearn — guide de développement (à lire avant d'écrire du code)

Application Expo / React Native (expo-router), hors-ligne d'abord, SQLite locale, serveur futur.
Dossier racine = ce dépôt. Tests : `node tests/all.mjs`. Aucune installation de paquet n'est possible : n'importer QUE
les paquets de `package.json` (react-native, expo-router, expo-sqlite, expo-secure-store, expo-constants, expo-crypto,
expo-file-system, expo-haptics, expo-image, expo-linear-gradient, expo-linking, expo-localization, async-storage,
netinfo, react-native-svg, reanimated, safe-area-context, @expo/vector-icons). Interdit : expo-notifications, expo-av,
expo-speech, expo-sharing, expo-clipboard, expo-camera, expo-image-picker, expo-document-picker, expo-print...
(Metro échoue à l'import d'un paquet absent). Pour ces fonctions : interface (adaptateur) + implémentation dans l'app.

## Règles d'or
1. **Honnêteté des données** : jamais de chiffre, prix, numéro, statistique, date réelle inventés. Contenu de démonstration
   marqué `[Exemple]` ; contenu IA/non relu marqué `reviewed = 0` (« Non relu ») ; données officielles `verified = 0`
   tant qu'une personne ne les a pas validées. Connexion externe simulée = libellée « simulation » à l'écran.
2. **Hors-ligne d'abord** : toute fonction marche sans réseau avec données locales ; le réseau enrichit.
3. **Léger** : pas de gros assets dans le code. Contenu lourd = packs téléchargeables (`content_packs`).
4. **Ne pas casser l'existant** : ne jamais modifier une migration publiée, ni les fichiers d'un autre lot.
5. **Mineurs / sécurité** : par défaut le plus protecteur (pas de contact public, pas de données exposées).

## Où brancher quoi (un fichier par lot, jamais de conflit)
Lot = identifiant parmi a1 b1 b2 c1 c2 c3 d1 d2 e f g1 g2 g3 h i j j2.
| Besoin | Fichier du lot |
|---|---|
| Tables / colonnes | `db/modules/wp_<lot>.ts` → `migrations` (versions de la plage du lot : a1=10-19, b1=20-29, b2=30-39, c1=40-49, c2=50-59, c3=60-69, d1=70-79, d2=80-89, e=90-99, f=100-109, g1=110-119, g2=120-129, g3=130-139, h=140-149, i=150-159, j=160-169, j2=170-179) |
| Données de départ | même fichier → `seeds` (`{id, version, run(db, now)}`, idempotent, `ON CONFLICT DO UPDATE`) |
| Export RGPD / effacement | même fichier → `userTables` ({table, where} avec `?` = userId ; ordre de création) |
| Conflits de synchro | même fichier → `conflicts` (entité → server_wins / last_write_wins / merge_progress) ; enregistrer les changements avec `enqueueChange` (`sync/queue.ts`) |
| Textes | `i18n/wp/<lot>.ts` : objet `wp_<lot>: {...}`, MÊMES clés en fr/en/ar/pt (tests/structure.mjs vérifie). Accès : `t.wp_<lot>.cle`. Pas de texte en dur dans les écrans. |
| Entrées de menu | `features/hub/entries/<lot>.ts` (placement learn/practice/more/home) ; affichées par `<HubList placement=.../>` |
| Écrans | `app/<domaine>/...` : créer SEULEMENT des fichiers neufs sous un dossier propre au lot ; pas de doublon de route |
| Logique pure | `features/<domaine>/*.ts` sans import React/Expo → testable avec Node |
| Accès base | `features/<domaine>/repository.ts` (fonctions async prenant `db: SQLiteDatabase`) |
| Couverture | `docs/coverage/<lot>.json` : règles `{match, status: done|partial|todo, blocked?: true, note}` ; `match` = sous-chaîne d'une ligne de `docs/arborescence.md` ; `blocked` = prêt côté app, manque seulement la connexion externe |
| Contrat serveur | `docs/api/<lot>.md` (routes, JSON, erreurs) + interface `<Nom>Transport` avec implémentation Mock (« simulation ») et Http (`integrations/http.ts` `apiFetch`) |
| Modifs nécessaires dans un fichier partagé | NE PAS le faire : écrire la demande précise dans `docs/integration/<lot>.md` |
| Tests | `tests/wp_<lot>.mjs` (Node) ; base réelle : `import { createTestDb } from './helpers/db.mjs'` |

## Interface (design)
`import { ... } from '../../components/ui'` : Button, Input, Card, HeroCard, Chip, ProgressBar, Skeleton, ListItem,
SectionTitle, Pill, IconTile, Toggle, Screen, ScreenHeader, StateView, AppFooter, FadeIn, PressableScale, Reaction,
CountUp, Confetti. Styles : `const useStyles = makeStyles((colors, mode) => ({...}))` (`theme/ThemeContext`), jamais de
couleur en dur ; tokens `spacing, radius, font, MIN_TOUCH` (`theme/tokens`). Zones tactiles ≥ 44. Texte sur fond : contraste AA.
NE PAS appeler `useStyles()` dans une fonction appelée un nombre variable de fois (passer `styles` en paramètre).
Chaque écran : état chargement (Skeleton), vide, erreur (StateView), mode sombre, RTL (arabe : utiliser start/end,
`flexDirection: 'row'` s'inverse tout seul), libellés accessibles (`accessibilityLabel`), animations via composants Motion
(respectent le réglage « réduire les animations »).
Navigation : `useRouter().push('/chemin')` ; paramètres `useLocalSearchParams`.
État global : `useApp()` → `{ t, lang, db, ... }` (`state/AppContext.tsx`).

## Modèles à imiter
Section catalogue : `features/catalog/*` + `app/catalog/*`. Exercices : `features/practice/*` + `app/exercises/*`.
Confidentialité : `features/privacy/*`. Authentification (contrat) : `features/auth/transport.ts`.
Droits / quotas : `features/entitlements/api.ts` (`getPlan`, `quotaLeft`, `consumeQuota`).

## Contrôle qualité avant de rendre un lot
`node tests/all.mjs` doit passer ; relire chaque écran (3 états, sombre, RTL) ; lignes de couverture à jour ; aucun
`TODO` ni `lorem` ; aucun import hors dépendances autorisées.
