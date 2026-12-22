# Contrat serveur — lot f (analytique d'usage)

Interface `AnalyticsTransport` (`features/analytics/events.ts`) : `MockAnalyticsTransport` (simulation, affichée comme telle) et `HttpAnalyticsTransport`.
L'envoi n'a lieu qu'avec le consentement `usage_analytics` (registre `f_consents`) ; le retrait vide la file locale non envoyée.

## POST /v1/analytics/events
Corps : `{ "anonId": "anon_…", "lang": "fr|en|ar|pt", "events": [ { "name": "screen_view|feature_used|session_start|export_done|goal_created|report_generated", "props": { "cle_a_z": "valeur [a-z0-9_.-]{1,32}" | nombre | booléen }, "hour": 1767225600000 } ] }`
- Au plus 50 événements par lot ; `hour` = horodatage arrondi à l'heure ; aucun identifiant de compte, aucun texte libre.
- Réponse 200 : `{ "accepted": 50 }`. Erreurs : 400 `invalid` (lot mal formé), 401 `unauthorized`, 429 `rate_limited` (réessayer plus tard ; les événements restent en file), 5xx.
- `anonId` est un pseudonyme aléatoire local (`app_settings.f_anon_id`), non relié au compte.

## À prévoir côté serveur (non implémenté)
- Agrégats de cohorte et moyennes d'admission vérifiées (6.3), indicateurs d'impact globaux (23) : tant que non fournis, l'app affiche « Non communiqué ».
