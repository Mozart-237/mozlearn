# API lot j — notifications et bien-être

Aucune route n'est requise pour le fonctionnement hors ligne. Contrat prévu pour un futur serveur :

## PushTransport (features/notify/logic.ts)
Interface `{ channel: 'push'|'sms'|'email'|'whatsapp', available, blocked, requestPermission(), send(msg) }`.
Implémentation actuelle : `UnavailablePushTransport` (`blocked=true`, `available=false`, résultat `simulated:true`, raison `adapter_unavailable`) car `expo-notifications` n'est pas installé. Aucun envoi réel.

Quand un adaptateur sera disponible : `POST /notifications/push-tokens` `{ token, platform }` -> `204` ; erreurs `401`, `429`.
Envoi serveur : `POST /notifications/send` `{ userId, channel, category, title, body }` -> `{ id, status }`. Le serveur doit respecter les préférences, heures calmes et plafond renvoyés par `GET /notifications/prefs`.

## Préférences
`GET/PUT /notifications/prefs` : `{ categories: {study:bool,...}, quiet: {enabled,start,end}, dailyCap }`. Entité de synchronisation : non (locale).

## Ressources d'aide
`GET /wellbeing/help?country=XX` -> `{ resources: [{ id, label, contact, url, verified }] }` (format de `data/config/help_resources.example.json`). Les numéros doivent être validés par une personne avant `verified:true`.
