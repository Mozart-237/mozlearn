# Écrans — correspondance avec le PDF « Écrans, composants UI et prompts » (charte Aurore)

Statut honnête : ✔ appliqué dans le code · ◐ présent mais style Aurore partiel · ✖ non fait.
Aucun écran n'a été vérifié visuellement sur appareil par l'auteur du code (logique et rendu serveur seulement).

## Charte appliquée
- Palette Aurore (blanc dominant, bleu #093668, orange #F77F14, vert #1A9048) — `theme/tokens.ts` ✔
- Rayons 24 / 32 (sheets) / boutons pilule 56 — ✔
- Barre d'onglets flottante, bulle bleue glissante, haptique — `components/ui/FloatingTabBar.tsx` ✔ (fond blanc opaque : pas de flou, expo-blur absent)
- Soleil dont les rayons montrent la progression — `components/brand/Sun.tsx` ✔
- Police Sora ✔ (assets/fonts, theme/fonts.ts ; repli sur la police système si le chargement échoue)
- Soleil qui se réduit en pastille au scroll ✔ (accueil)
- Barre flottante : blanc à 94 % d'opacité (pas de flou réel : expo-blur absent) ✔
- Glissement des cartes de révision (droite = Bien, gauche = À revoir) ✔ ; ligne orange de lecture (leçons) ✔ ; vibration de réussite (OTP, résultats ≥ 70 %) ✔

## Onglets (5)
Accueil (E19) ✔ `app/(tabs)/home.tsx` · Concours ✔ `contests.tsx` · Réviser ✔ `revise.tsx` · S'entraîner ✔ `practice.tsx` · Profil ✔ `profile.tsx`

## Autres écrans (état)
E01 lancement ✔ soleil animé (rayons un à un) + arcs de pages sur l'écran de bienvenue
E03 code OTP ✔ 6 cellules ; succès : soleil vert animé (`components/ui/OtpCells.tsx`)
E25/E35 flashcards ✔ retournement 3D (`components/ui/FlipCard.tsx`) 
E32 résultats ✔ soleil dont les rayons suivent le score + décompte + confettis > 80 %
E12/E13 catalogue ✔ arcs de pages, échéances animées ; fiche ✔ soleil · E54 hors-ligne ✔ jauge en soleil · E57–E59 paiement ✔ soleil vert + vibration + message « ne payez pas une seconde fois »
E06 onboarding ✔ petit soleil en haut à droite dont les rayons montent à chaque étape
E45 progression ✔ constellation des matières (écran Analyse)
A01–A12 back-office : `server/admin/` ◐

Non vérifié visuellement sur appareil. Typage non contrôlable ici (pas de paquets), logique testée par `node tests/all.mjs`.

## Correspondance E → dossier de routes (`app/`)
E01–E11 `(onboarding)`, `account`, `security`, `guardian` · E12–E18 `catalog` · E19 `(tabs)/home` · E20–E21 `adaptive`, `after` · E22–E29 `content`, `study`, `tools`, `method` · E31–E33 `exercises`, `qbank` · E34 `annales` · E35 `study/cards`, `notebook` · E36–E38 `mock` · E39 `written` · E40 `oral` · E41 `wellbeing` · E42–E43 `ai` · E45–E46 `analytics` · E47 `gamify` · E48 `wellbeing` · E49–E53 `community`, `tutoring` · E54–E56 `offline`, `packs`, `logistics` · E57–E60 `payments` · E61–E64 `orientation`, `after`, `funding` · E66 `school` · E67 `notify` · E68–E69 `support`, `ecosystem` · A01–A12 `server/admin`

## Ajustements de la dernière relecture
- Mauvaise réponse en orange doux, jamais en rouge (exercices, questions, résultats) ✔
- Résultats < 70 % : « Voici vos prochains points à gagner » (4 langues) ✔
- Glissement des cartes : teinte verte (droite) / orange (gauche) sous le doigt ✔
- Hors connexion : pastille « Vous pouvez continuer à réviser » sur l'accueil ✔
- Non fait : E44 scanner (caméra absente), E26 lecteur vidéo, E56 partage hors internet. Effet verre : dégradé translucide (pas de flou réel sans expo-blur). Constellation : pincer pour zoomer et toucher une étoile ouvre la matière. Résultats : 3 cartes dépliables (forces, erreurs, temps).
