# Contrat serveur — lot e (intelligence artificielle)

Tant que `apiUrl` n'est pas configuré, l'application utilise le repli local (recherche dans le contenu présent, passages cités,
libellé « Réponse locale — pas d'IA connectée »). Authentification : `Authorization: Bearer <jeton>`. Erreurs : `401`, `429` (quota), `400`, `5xx`.

## POST /v1/ai/chat
Requête (déjà filtrée et expurgée des données personnelles côté appareil ; le serveur DOIT refaire les contrôles) :
```json
{ "query": "string", "lang": "fr|en|ar|pt", "mode": "qa|step|socratic|rephrase", "level": "simple|standard|advanced",
  "context": { "kind": "lesson", "id": "…" } , "history": [{ "role": "user|assistant", "content": "…" }], "minor": true }
```
Réponse complète : `{ "text": "…", "sources": [{ "kind": "lesson|flashcard|question|sheet|remote", "ref": "…", "title": "…", "snippet": "…", "url": "…" }], "model": "…" }`.
Flux (option) : `Accept: application/x-ndjson`, lignes `{"delta":"…"}` puis `{"done":true,"sources":[…],"model":"…"}` (voir `NdjsonParser`).

Règles côté serveur : citation obligatoire (≥ 1 source fournie, sinon l'appareil refuse l'affichage) ; ne jamais produire de chiffres officiels de concours
(places, seuils, dates, frais) absents des sources ; pas de contenu inapproprié pour mineurs ; mode `socratic` = questions de guidage sans la réponse ;
`rephrase` adapte au niveau. Un chiffre officiel absent des sources citées fait rejeter la réponse par l'appareil.

## POST /v1/ai/reports
`{ "messageId": "…", "reason": "wrong|biased|inappropriate|no_source|other", "note": "…" }` → 204. Alimenté par la file de synchro (`e_ai_reports`).

## GET /v1/ai/templates
Renvoie `exportTemplates()` (`features/ai/prompts.ts`) : modèles `qcm`, `flashcards`, `lesson`, `plan`, chacun `{id, version, vars, system, user, schema}`.
La sortie du modèle doit être un JSON strict conforme à `features/ai/validate.ts` (clés inconnues refusées, `sources` obligatoires, QCM : exactement
une bonne réponse, leçon : sous-ensemble LaTeX de `features/latex`, plan : jours relatifs sans date calendaire). Le serveur doit valider avec les mêmes schémas.

## Quotas
Appliqués côté appareil (`consumeQuota`, fonction `ai_chat`) et OBLIGATOIREMENT côté serveur (réponse `429`). Les limites par offre sont des paramètres
(`e:config`), jamais codées en dur comme offre officielle.

## Synchronisation
`e_ai_reports` (server_wins), `e_ai_generated` (last_write_wins). Conversations : tables du socle `ai_conversations` / `ai_messages`.
