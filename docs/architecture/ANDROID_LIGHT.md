# Version Android allégée (arborescence 11.1)

Objectif : faire tourner MozLearn sur des appareils d'entrée de gamme (2 Go de RAM ou moins, stockage restreint, réseaux 2G/3G coûteux). **Aucune mesure sur appareil réel n'a été réalisée dans cet environnement** : ce document décrit la stratégie et ce que le dépôt fait déjà ; les seuils chiffrés sont des **objectifs à valider**, pas des résultats.

## 1. Principes
1. **Hors-ligne d'abord** : tout fonctionne avec la base locale ; le réseau enrichit. Le serveur n'est jamais requis pour étudier.
2. **Contenu lourd hors de l'application** : les cours, annales et QCM sont des packs téléchargeables à la demande (lot h, `docs/PACK_FORMAT.md`), pas des assets embarqués.
3. **Pas de gros assets** : icônes vectorielles (`react-native-svg`), pas de vidéos, images optionnelles et référencées par le pack.
4. **Données minimales** : téléchargements fractionnés, repris (Range), vérifiés (SHA-256), uniquement sur demande ou en Wi-Fi ; différentiels (seuls les fichiers modifiés sont retéléchargés).

## 2. Ce que fait déjà le dépôt
| Mesure | Où |
|---|---|
| Base SQLite locale, synchronisation différée avec recul exponentiel | `db/`, `sync/` |
| Packs avec manifeste, reprise Range, vérification par fichier et checksum global, mise à jour différentielle | lot h ; serveur : `routes/packs.mjs` |
| Mode données minimales, file d'attente hors ligne | lots h/j (voir `docs/COUVERTURE.md`, section 8) |
| Animations réductibles, mode sombre, zones tactiles ≥ 44 | `theme/`, `components/ui` |
| Charge utile serveur légère : JSON compact, `Cache-Control` sur packs, lots de synchro plafonnés (100 opérations) | serveur |
| Aucune dépendance de notifications, caméra, audio ou vidéo dans l'application aujourd'hui | `package.json` |

## 3. Pistes d'allègement à mettre en œuvre et mesurer
| Levier | Détail | Vérification à faire |
|---|---|---|
| Format de livraison | **Android App Bundle (AAB)** pour que le Play Store serve uniquement l'ABI et la densité de l'appareil ; envisager `arm64-v8a` + `armeabi-v7a` seulement | Taille de l'APK/AAB sur le profil de production |
| Moteur JS | Hermes (par défaut avec Expo) : démarrage et mémoire réduits | Temps de démarrage à froid sur un appareil de référence |
| Réduction du code | Minification, retrait des ressources inutilisées (`android.enableShrinkResourcesInReleaseBuild`, `enableProguardInReleaseBuilds` via `expo-build-properties`) ; polices limitées aux langues utiles (arabe, latin) | Taille avant/après |
| Chargement paresseux | Écrans lourds (outils, graphiques, LaTeX) chargés à l'usage ; listes virtualisées | Mémoire maximale en navigation |
| Rendu LaTeX | Rendu natif léger (sous-ensemble géré, `features/latex`), pas de WebView ni de MathJax embarqué | Latence d'affichage d'une leçon longue |
| Réseau | Compression côté proxy (gzip/brotli) des réponses JSON ; images en WebP/AVIF ; pas de polling (synchro à l'ouverture, au retour du réseau, manuelle) | Octets échangés par séance d'étude |
| Stockage | Gestion des packs : taille affichée avant téléchargement, suppression par pack, avertissement d'espace insuffisant | Comportement à disque presque plein |
| Batterie | Pas de service en arrière-plan permanent ; rappels locaux planifiés | Consommation sur 24 h |
| Appareils de test | Au minimum : Android 8–10, 1–2 Go de RAM, écran 720p, stockage ≤ 16 Go ; tests de bout en bout sur réseau limité (profil 2G/3G simulé) | Rapport par appareil |

## 4. Objectifs proposés (à valider par la mesure)
Taille d'installation la plus faible possible (cible à fixer après un premier AAB de production), démarrage à froid acceptable sur l'appareil de référence, fonctionnement complet sans réseau après le premier téléchargement d'un pack, aucune écriture réseau bloquante pour l'interface. Chaque objectif doit être transformé en chiffre mesuré dans un rapport de test appareil avant d'être annoncé.

## 5. Distribution
Play Store (AAB), mais aussi APK direct hors magasin pour les zones à faible connectivité (partage entre téléphones, kiosques hors ligne : phase 4) ; dans ce cas, signature stable et vérification d'intégrité communiquée avec le fichier. Les packs de contenu peuvent être préchargés sur kiosque/cartes mémoire puis importés (le format de pack est autonome et vérifiable hors ligne).
