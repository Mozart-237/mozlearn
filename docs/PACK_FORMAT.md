# Format de pack de contenu MozLearn (`mozlearn-pack`, schéma 1)

Un pack est un fichier JSON, **un par concours/matière/langue**, téléchargé par le lot h puis importé par
`features/study/packImport.ts`. Les leçons sont rédigées en **LaTeX** (générées par IA, stockées en ligne, lues hors-ligne).
Validation : `features/study/pack.ts` (`validatePack`). Ligne de commande :

```
node --experimental-strip-types --no-warnings --import ./tests/register.mjs scripts/validate-pack.mjs pack.json [--strict]
```

Exemple complet : `data/packs/ise-demo.pack.json` (régénéré par `scripts/build-demo-pack.mjs`).

## Racine

| Champ | Type | Règle |
|---|---|---|
| `format` | `"mozlearn-pack"` | obligatoire |
| `schema` | `1` | obligatoire |
| `id` | chaîne `[a-z0-9][a-z0-9_.-]{0,63}` | identifiant stable du pack |
| `version` | entier ≥ 1 | un import d'une version plus **ancienne** est refusé ; même version = réimport idempotent |
| `lang` | `fr`\|`en`\|`ar`\|`pt` | langue des textes du pack |
| `title` | chaîne | |
| `scope` | `{ subject, exam? }` | code de matière (`mathematiques`…) ; code de concours facultatif |
| `generated` | `{ by: "ai"\|"human", model?, date? }` | `model` obligatoire si `by = "ai"` ; `date` = `AAAA-MM-JJ` |
| `reviewed` | `0`\|`1` (défaut `0`) | `1` exige `reviewer` (nom du relecteur). Tant que `0` : mention « Générée par IA — non relue » |
| `reviewer` | chaîne | relecteur humain |
| `topics` `lessons` `flashcards` `questions` `mindmaps` `annales` | tableaux | facultatifs, 5000 éléments max |

Les identifiants des éléments sont locaux au pack et préfixés à l'import (`t_`, `l_`, `f_`, `q_`, `m_`, `a_`). Une leçon peut
référencer un thème déjà présent dans l'app (`"topic": "algebre"` ↔ `t_algebre`).
Les textes sont stockés `{ fr: texte, <lang>: texte }` (repli français).

## `topics[]`
`{ id, subject, name, summary? }` — `subject` = code de matière existant (sinon le pack est rejeté, rien n'est écrit).

## `lessons[]`
```json
{ "id": "ise-complexes", "topic": "ise_complexes", "title": "…", "format": "latex", "body": "\\section{…} …",
  "durationMin": 20, "difficulty": 3,
  "media": [{ "id": "fig-1", "kind": "image", "file": "media/plan.svg", "caption": "…" }],
  "provenance": { "model": "…", "date": "2026-12-12" } }
```
* `format` : `latex` ou `richtext` (mini-langage historique `# ## - > $…$`). Les leçons existantes sans colonne restent `richtext`.
* `body` : 300 000 caractères max. Le LaTeX est validé (`features/latex/validate.ts`) : accolades, `\begin/\end`, `$`, `\left/\right`
  → **erreur = pack rejeté**. Commandes non gérées → **avertissement** (affichées en texte, jamais perdues).
* `media[].file` : chemin **relatif au pack**, sans `..`, sans URL. Dans le corps : `\includegraphics{<id du média>}` + `\caption{…}`.
  Le fichier est lu plus tard ; tant que le pack n'est pas téléchargé (`pack_downloads.status = 'ready'`) un emplacement est affiché.

### Sous-ensemble LaTeX géré
Texte, `\section \subsection \subsubsection`, `\textbf \textit \emph \underline \texttt`, `itemize/enumerate`, encadrés
`theorem definition proof example remark property lemma proposition corollary exercise` (+ `exemple remarque propriete lemme exercice methode attention rappel`),
`$…$ \(…\) \[…\] $$…$$ equation align gather`, `\frac \dfrac \binom \sqrt[n] ^ _ \sum \prod \int \iint \oint \lim \max \min` (bornes), lettres grecques,
`\leq \geq \neq \approx \in \subset \infty \to \Rightarrow \Leftrightarrow …`, `\mathbb{R,N,Z,Q,C}`, `\vec \overline \hat \tilde`,
`pmatrix bmatrix vmatrix cases aligned`, `\left…\right`, `\text \mathrm \operatorname`, accents (`\'e`), `\includegraphics \caption`.
Tout le reste est conservé en texte (`\commande` en gris) et compté.

## `flashcards[]`
`{ id, topic, front, back, difficulty? }` — recto/verso en mini-langage `$…$`. Répétition espacée SM-2 (`features/learning/algorithms.ts`).

## `questions[]` (QCM)
```json
{ "id": "ise-cx01", "topic": "ise_complexes", "chapter": "complexes", "kind": "single",
  "statement": "Module de $z = 3+4i$ ?", "choices": [{ "label": "5", "correct": true }, { "label": "7", "correct": false }],
  "explanation": "…", "difficulty": 1, "points": 1, "year": 2024 }
```
`kind` : `single` (exactement 1 bonne réponse), `multiple` (≥ 1), `true_false`, `numeric` (`answerKey: { numeric, tolerance? }`, pas de `choices`).
2 à 8 choix, libellés uniques. `chapter` obligatoire (clé de regroupement et des statistiques). `difficulty` 1–5.

## `mindmaps[]`
`{ id, topic, title, nodes: [{ id, label, x?, y? }], links: [{ from, to, label? }] }` — 80 nœuds max ; placement radial automatique
si `x/y` absents ; tout lien doit viser un nœud existant.

## `annales[]` (index, jamais le PDF)
`{ id, exam, year, title, pdfUrl?, solutionUrl?, themes: [{ chapter, count }], example? }` — URL `https://` uniquement. `themes` alimente
les statistiques de fréquence par chapitre. `example: true` = donnée de démonstration (bandeau affiché).

## Import (`importPack(db, json)`)
1. Validation stricte (aucune écriture si invalide). 2. Une transaction : thèmes, leçons, médias, flashcards, QCM, cartes, annales,
index plein texte, registre `c1_packs`. Erreur en cours d'écriture → rollback complet. 3. **Idempotent** : même pack deux fois = même état.
4. Éléments disparus d'une version à l'autre : leçons/QCM **dépubliés** (l'historique de l'élève les référence), flashcards/cartes/annales supprimées.
