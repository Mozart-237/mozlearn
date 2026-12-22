# Contrat serveur — lot i (monétisation et paiements)

Toutes les routes : JSON, `Authorization: Bearer <jeton>`. Montants : nombre tel qu'affiché (aucune conversion côté app), devise ISO. L'application ne contient **aucun secret** : la signature des reçus est vérifiée par le serveur ; l'app ne contrôle que la forme et la cohérence (paymentId, userId, planId, dates).

## Plans — `PlanCatalogTransport`
`GET /plans?country=XX` -> `{ simulated:false, plans:[{ id, kind: free|monthly|annual|exam_pack|day|week|family|school, code, title, priceAmount|null, priceCurrency|null, country, examDate|null }] }`.
Un plan sans prix complet est « Non communiqué » et non payable. Configuration propriétaire : `data/config/plans.example.json` (EXEMPLE).

## Paiement — `PaymentTransport`
- `POST /payments` `{ idemKey, paymentId, planId, method: mobile_money|card|voucher|agent|operator_bill, operator, phone, payerKind: self|third_party }` -> `{ simulated, externalRef, state: pending|failed, error? }`. Le serveur DOIT être idempotent sur `idemKey` (rejeu hors-ligne). Le numéro n'est jamais stocké en clair sur l'appareil (2 derniers chiffres).
- `GET /payments/:id?ref=` -> `{ simulated, state: created|pending|confirmed|failed|expired|cancelled|refunded|disputed|unknown, receipt }`. `receipt` (obligatoire si `confirmed`) : `{ paymentId, userId, planId, validUntil|null, issuedAt, number, alg, signature }` (signature >= 32 caractères base64/base64url).
- `POST /payments/:id/cancel` `{ ref }` -> `{ simulated, cancelled }`.
Erreurs : 401 unauthorized, 422 invalid, 429 rate_limited.

## Machine à états
created -> pending | failed | expired | cancelled ; pending -> confirmed | failed | expired | cancelled ; confirmed -> refunded | disputed ; disputed -> confirmed | refunded. Les autres états sont terminaux. Droit `premium` (table `entitlements`, id `ent_<paymentId>`, idempotent) accordé UNIQUEMENT à la confirmation avec reçu de forme valide ; remboursement => droit `cancelled`. Une réponse `simulated:true` n'accorde rien (sauf mode démo explicite : 24 h, source `demo`).

## Webhooks opérateurs (côté serveur)
Orange, MTN, Wave, M-Pesa, Airtel notifient le serveur (signatures opérateur vérifiées côté serveur). Le serveur met à jour l'état du paiement ; l'app le découvre à la réconciliation. Un webhook rejoué ne change rien (idempotence sur `idemKey`/`externalRef`).

## Réconciliation
L'app appelle `GET /payments/:id` pour les paiements created/pending/confirmed/disputed et applique l'état distant si la transition est autorisée ; état `unknown` = on garde l'état local. Un paiement confirmé sans droit (app tuée) est réparé sans double octroi.

## Remboursements, promos, essai
`POST /payments/:id/refund` `{ reason }` -> `{ simulated, accepted }`. `POST /promos/validate` `{ code }` -> `{ simulated, valid, label, trial, reason? }` : la remise/durée d'essai est décidée par le serveur ; aucun calcul local. Parrainage : table a1 ; la récompense est appliquée par le serveur (nouvelle ligne de plan ou prolongation via reçu).

## Plans famille/école, accès solidaire
Mêmes routes avec `kind` family/school ; non proposés tant que `GET /plans` ne les renvoie pas.

## Conformité
Mentions légales : brouillon non relu. Facture/TVA émises par le serveur.
