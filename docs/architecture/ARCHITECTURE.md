# Architecture MozLearn

Ce document décrit l'architecture **cible** (PostgreSQL, Redis, moteur de recherche, stockage objets, CDN) et ce que le **serveur de référence** (`server/`) implémente réellement aujourd'hui. Les deux sont séparés pour ne rien laisser croire : le serveur de référence tourne avec SQLite et Node seul ; il valide les contrats `docs/api/*.md` et sert de modèle, pas de production à l'échelle d'un pays.

## 1. Vue d'ensemble

```
 Application Expo (Android allégé, iOS, PWA)        Back-office web (server/admin, statique)
        │  HTTPS JSON, jetons HMAC                              │
        ▼                                                      ▼
 ┌───────────────────────── API Gateway / reverse proxy (TLS, limitation de débit, WAF) ─────────────────┐
 │  Auth/Identité │ Catalogue │ Contenu & packs │ Évaluation/Synchro │ Paiement │ Notification │ Analytics │ IA │ Communauté/Tutorat │ École │
 └─────────┬────────────┬───────────────┬──────────────────┬──────────────┬───────────────┬──────────────┘
      PostgreSQL     Redis        Moteur de recherche   Stockage objets + CDN     File de messages
```

Le serveur de référence est **un seul processus modulaire** : un fichier de routes par domaine (`server/src/routes/*.mjs`). Chaque module peut devenir un service autonome sans changer le contrat HTTP.

## 2. Services : cible et référence

| Domaine (arborescence 11.2) | Cible | Référence (`server/`) | Écart |
|---|---|---|---|
| Authentification | Service dédié, OTP SMS/WhatsApp/e-mail, social login | `routes/identity.mjs` : OTP e-mail/téléphone via l'interface `OtpSender`, jetons HMAC, rotation du refresh, sessions | Aucun fournisseur SMS/e-mail réel ; pas de connexion sociale (réponse 503) |
| Contenu | Service + CMS, recherche plein texte, CDN | `routes/cms.mjs`, `routes/packs.mjs` : workflow, versions, licences, packs avec SHA-256 et Range | Fichiers en base (BLOB) ; pas de recherche serveur |
| Évaluation / synchro | Service avec Postgres, journal d'événements | `routes/sync.mjs` : push idempotent, pull par curseur, conflits (`sync/conflicts.ts`) | Un enregistrement par (utilisateur, entité) ; pas de fusion champ par champ hors `merge_progress` |
| Paiement | Service isolé (PCI hors périmètre grâce aux agrégateurs) | `routes/payments.mjs` : plans, initiation idempotente, webhook signé, réconciliation, remboursement | Fournisseur « sandbox » : ne confirme jamais seul ; aucun Mobile Money réel |
| Notification | Service + files, FCM/APNs/SMS | `routes/engagement.mjs` : préférences, heures calmes, plafond, interface `NotificationSender` (journal) | Rien n'est envoyé réellement |
| Analytics | Collecte → entrepôt, pipelines | `analytics_events` + KPI SQL (`routes/pilotage.mjs`) | Pas d'entrepôt ; KPI calculés à la demande |
| IA | Passerelle vers modèles, quotas, cache | `routes/ai.mjs` : interface `AiProvider` ; fournisseur par défaut = refus ; quotas, cache, journal | Aucun modèle branché |
| Tutorat / temps réel | Service avec WebSocket | `routes/community.mjs` : réservations, avis, messages, jumelage ; `classroom/status` = indisponible | Pas de temps réel |
| Bases | PostgreSQL, Redis, recherche | SQLite (`node:sqlite`, WAL), limiteur en mémoire | Voir §4 |
| Stockage objets + CDN | S3 compatible + CDN avec nœuds africains | BLOB SQLite | Voir §5 |

Routes non implémentées (le contrat existe, le serveur répond 404) : gamification (c2), outils c3, post-examen b2, concours blancs d1, corrections d2, écosystème g3 (partenaires, marketplace, webhooks, SSO), codes de parrainage et packs de langues (a1), bien-être j. Elles ne dépendent d'aucune décision d'architecture : ce sont des tables et des routes supplémentaires.

## 3. Modèle de données (référence)

Migrations versionnées dans `server/src/migrations.mjs` (11 versions, jamais modifiées après publication). Tables principales : `users`, `user_roles`, `sessions`, `otps`, `audit_log` (chaîné), `sync_records`, `exams` / `exam_events`, `cms_items` / `cms_versions` / `cms_reviews` / `licenses`, `packs` / `pack_versions` / `pack_files`, `plans` / `payments` / `payment_events` / `entitlements`, `posts` / `tutors` / `bookings`, `classes`, `tickets`, `flags` / `experiments`, `analytics_events`, `abuse_events`.

Invariants garantis par la base (et testés) :
* `entitlements.payment_id UNIQUE` : un paiement ne peut accorder qu'**un** droit.
* `payment_events.event_id PRIMARY KEY` : un événement de webhook n'est appliqué qu'une fois.
* `payments (user_id, idem_key) UNIQUE` : rejeu hors ligne = même paiement.
* `cms_reviews (item_id, version, reviewer_id) UNIQUE` : une relecture par personne et par version.

## 4. Bases prévues et passage à l'échelle

| Besoin | Cible | Pourquoi | Chemin depuis la référence |
|---|---|---|---|
| Données transactionnelles | **PostgreSQL** (réplique en lecture, PITR) | Concurrence d'écriture, réplication, JSONB, partitionnement | Les requêtes sont du SQL standard (pas de fonctions SQLite hors `INSERT OR REPLACE`/`ON CONFLICT`) ; remplacer `server/src/db.mjs` par un pilote Postgres ; les migrations SQL se portent presque telles quelles (`INTEGER PRIMARY KEY AUTOINCREMENT` → `BIGSERIAL`, `BLOB` → `BYTEA`) |
| Cache, limitation de débit, files, sessions chaudes | **Redis** | Le limiteur de `security.mjs` est local à un processus : plusieurs instances = plafond multiplié | Implémenter `createLimiter` sur `INCR`/`EXPIRE` ; cache IA et cache de catalogue dans Redis |
| Recherche (annales, leçons, KB) | **Moteur de recherche** (OpenSearch/Meilisearch/Typesense) | Plein texte multilingue (fr, en, ar, pt) | Indexer à la publication (`cms.publish`, `packs.publish`) ; la référence n'expose aucune recherche serveur (l'application a son index local) |

SQLite ne supporte qu'**un seul écrivain** : l'instance de référence suffit à un pilote, pas à un pic de concours.

## 5. Stockage objets et CDN

* **Cible** : fichiers de packs et médias dans un stockage objets compatible S3, **immuables** et adressés par version (`packs/<id>/<version>/<fichier>`), servis par un CDN avec **points de présence africains** (ou à défaut le plus proche, avec cache longue durée). La réponse `Range` et l'en-tête `ETag` = SHA-256 existent déjà (reprise de téléchargement sur réseau instable).
* **Référence** : BLOB dans `pack_files`, servi par `GET /v1/packs/:id/files/*` avec `Accept-Ranges`. Pour migrer : `packs.publish` écrit l'objet dans le stockage et le manifeste porte une URL signée ou un chemin CDN ; la vérification SHA-256 côté application ne change pas.
* Packs `premium` : le droit d'accès est vérifié par l'API ; avec CDN, utiliser des URL signées à durée courte (le CDN ne voit pas les jetons).
* Les PDF d'annales ne sont **jamais** stockés par défaut : l'index (`annales[]`) pointe vers une URL ; hébergement uniquement avec licence valide (voir `COMPLIANCE.md`).

## 6. Pics de la veille de concours

Le trafic est très corrélé : des dizaines de milliers d'élèves téléchargent, se synchronisent et s'entraînent dans la même fenêtre de 24 h. Plan de montée en charge :
1. **Préparer l'application hors ligne** : packs téléchargés à l'avance (rappels J-7 et J-2, téléchargement Wi-Fi), de sorte que la veille tout fonctionne sans serveur. C'est la principale protection ; l'application est déjà hors-ligne d'abord.
2. **CDN devant les packs et le catalogue** (`Cache-Control: public` déjà posé sur les packs gratuits) ; pré-chauffage du cache.
3. **Instances sans état** derrière un équilibreur (jetons HMAC vérifiables partout ; limiteur et cache sur Redis).
4. **Lecture sur réplicas**, écritures de synchro par lots (`push` accepte 100 opérations), file d'attente pour les tâches différées (notifications, réconciliation de paiements).
5. **Dégradation volontaire** : fonctionnalités non essentielles (analytics, classements, IA) désactivées via **feature flags** (`/v1/flags`) ; `GET /status` informe l'application ; l'application garde sa file locale et réessaie avec recul exponentiel (`sync/backoff.ts`).
6. **Tests de charge** avant chaque saison : `server/scripts/loadtest.mjs` (voir `OPERATIONS.md`). La référence n'a **pas** été éprouvée à l'échelle : ne pas en déduire une capacité.
7. Alertes sur `5xx`, latence p95, file de paiements `pending`, saturation base.

## 7. Idempotence et résilience (arborescence 11.9)

* Synchro : `opId` unique, résultat mémorisé, rejeu sans effet.
* Paiements : clé d'idempotence client, `event_id` de webhook, réconciliation périodique qui interroge le fournisseur pour les paiements restés `pending`.
* Mode dégradé : `GET /health` (base), `GET /v1/status` (publication manuelle de l'état), refus explicite `ai_unavailable` plutôt qu'une réponse inventée.

## 8. Formules de calcul publiées

**Score de fiabilité d'un contenu (0–100)** : sources citées `min(3, n) × 15` (max 45) + relectures humaines distinctes `min(2, n) × 20` (max 40) + licence valide (annales ; 10 points sans objet pour les autres types) + 5 si aucune alerte de validation. Il mesure la *traçabilité du contrôle*, pas l'exactitude : il ne remplace pas la relecture.

**Rétention J+n** : parmi les comptes dont la cohorte a atteint J+n (jour UTC d'inscription + n ≤ aujourd'hui), part qui a une activité authentifiée ce jour-là (`user_days`). **Conversion** : comptes ayant au moins un paiement confirmé / comptes. **NPS** : (% promoteurs 9–10 − % détracteurs 0–6) sur 90 jours ; `null` sans réponse. Aucune valeur par défaut : « pas encore de données » est affiché tel quel.
