# Exploitation

## 1. Supervision et observabilité (arborescence 11.6)

| Besoin | Mécanisme | Où |
|---|---|---|
| Santé | `GET /health` → `{status, version, schema, uptimeSec}` ; 503 si la base ne répond pas. Sonde Docker intégrée | `routes/pilotage.mjs` |
| Métriques | `GET /metrics`, format texte Prometheus : `mozlearn_http_requests_total{method,route,status}`, `…_duration_ms_sum/_count`, `mozlearn_uptime_seconds`, `mozlearn_users_total`, `mozlearn_sessions_active`, `mozlearn_payments{state}`, `mozlearn_tickets_open`, `mozlearn_moderation_pending`, `mozlearn_abuse_events_1h`. Protéger par `METRICS_TOKEN` ou réseau interne | idem |
| Journaux | Une ligne JSON par événement (`ts, level, msg, requestId, route, status, ms`), sans donnée personnelle ; à collecter par l'hébergeur (Loki, CloudWatch…) | `log.mjs` |
| Traçage | `X-Request-Id` renvoyé et journalisé : corrélation entre proxy, serveur et réclamation utilisateur. Un traçage distribué (OpenTelemetry) reste à brancher en cible | `app.mjs` |
| Statut public | `PUT /v1/admin/status` publie `ok / degraded / outage` + message ; l'application le lit via `GET /v1/status` (jamais « ok » inventé : `unknown` par défaut) | écran « Tickets » |

### Alertes recommandées (à configurer dans Prometheus/Alertmanager)
* `rate(mozlearn_http_requests_total{status=~"5.."}[5m]) / rate(mozlearn_http_requests_total[5m]) > 0.02` pendant 5 min.
* Latence moyenne `rate(…_duration_ms_sum[5m]) / rate(…_count[5m])` > seuil défini après tests de charge.
* `mozlearn_payments{state="pending"}` en hausse continue (webhooks perdus) → lancer la réconciliation.
* `mozlearn_abuse_events_1h` anormal ; `/health` ≠ 200 ; espace disque du volume > 80 % ; âge de la dernière sauvegarde > 26 h.

## 2. Sauvegardes

* `server/scripts/backup.mjs` : `VACUUM INTO` (copie cohérente à chaud, sans arrêter le serveur), `PRAGMA integrity_check` sur la copie (supprimée si corrompue), **rotation** (`--keep`, défaut 14 → 14 jours en quotidien). Le service `backup` de `docker-compose.yml` l'exécute chaque jour.
* **Une sauvegarde sur le même volume n'est pas une sauvegarde** : copier chaque fichier **chiffré** vers un autre emplacement/fournisseur (règle 3-2-1). Cette copie hors site n'est pas fournie : à brancher (rclone, S3, `scp`).
* Les sauvegardes contiennent des données personnelles : mêmes protections que la base ; rotation = durée maximale de conservation après effacement d'un compte (à documenter, voir `COMPLIANCE.md`).
* **Tester la restauration chaque trimestre** (ci-dessous). Une sauvegarde jamais restaurée n'est pas prouvée.

## 3. Migrations
Versionnées (`server/src/migrations.mjs`), appliquées au démarrage dans une transaction par version, table `schema_migrations`. Ne jamais modifier une migration publiée : en ajouter une. Appliquer à part : `node scripts/migrate.mjs <base>`. Avant une migration en production : sauvegarde, puis déploiement ; **pas de retour arrière automatique** (restaurer la sauvegarde si besoin).

## 4. Reprise après sinistre

Objectifs **proposés** (à valider par l'exploitant, non garantis par le logiciel) : RPO ≤ 24 h (sauvegarde quotidienne ; réduire avec des sauvegardes plus fréquentes ou la réplication PostgreSQL en cible), RTO ≤ 2 h.

Scénarios et procédure :
1. **Corruption / suppression de la base** : arrêter le conteneur ; restaurer le dernier fichier de `/backups` (`cp mozlearn-<date>.db /data/mozlearn.db`, supprimer `-wal`/`-shm`) ; démarrer ; vérifier `/health` et `GET /v1/admin/audit/verify` ; informer les utilisateurs si des écritures sont perdues (la synchro rejouera les opérations des téléphones, idempotentes par `opId` : les appareils reconstituent l'essentiel de leurs données).
2. **Perte de l'hôte** : redéployer l'image (`docker compose up -d`) sur un nouvel hôte avec le même `.env` (secrets) et le volume restauré depuis la copie hors site.
3. **Fuite de secret** : générer un nouveau `TOKEN_SECRETS` en tête de liste (l'ancien reste vérifiable 15 min puis le retirer), changer `OTP_PEPPER` (invalide les OTP en cours), `RECEIPT_SECRET` (conserver l'ancien pour vérifier d'anciens reçus si nécessaire) et `PAYMENT_WEBHOOK_SECRET` (coordonner avec le fournisseur) ; révoquer les sessions (`UPDATE sessions SET revoked_at=…`) si le refresh est exposé.
4. **Panne du fournisseur de paiement** : publier un statut « dégradé » ; les paiements restent `pending` ; après rétablissement, lancer la réconciliation (écran « Paiements »).

## 5. Runbook

| Symptôme | Vérifier | Action |
|---|---|---|
| Plus aucune réponse | `/health`, `docker logs`, espace disque | Redémarrer ; si base verrouillée, vérifier un seul processus écrivain |
| Beaucoup de 429 | Écran « Abus » : un sujet récurrent ou un pic légitime (veille de concours) ? | Relever `RATE_LIMIT_*` ou bloquer en amont (WAF) ; derrière un proxy, vérifier `TRUST_PROXY=1` (sinon toutes les requêtes semblent venir du proxy) |
| Utilisateurs sans code OTP | Journal `otp` du fournisseur ; `abuse_events` `otp_flood` | Basculer sur le canal de secours ; statut « dégradé » |
| Paiement débité sans accès | Écran « Paiements » : état ? | Lancer la réconciliation ; si le fournisseur confirme, le droit est créé (idempotent) ; sinon traiter manuellement via le support |
| Webhooks rejetés (401) | `abuse_events` `webhook_bad_signature` ; horloge du serveur (tolérance 5 min) ; secret | Resynchroniser l'heure (NTP) ; vérifier le secret partagé |
| Contenu contesté | — | `archive` l'élément ; `withdraw` le pack ; consigner dans l'audit ; contacter le titulaire des droits |
| Compte compromis | Écran « Utilisateurs » | « Déconnecter » (révoque toutes les sessions), « Suspendre » si besoin |
| Demande d'effacement/export | `DELETE /v1/me` / `GET /v1/me/export` (l'utilisateur) ; sinon procédure support | Consigner la demande, purger les sauvegardes à l'échéance |
| Altération du journal d'audit | `GET /v1/admin/audit/verify` → `ok:false` | Incident de sécurité : isoler, restaurer, enquêter |

## 6. Tests de charge
`node server/scripts/loadtest.mjs --url http://127.0.0.1:8080 --path /v1/packs --concurrency 100 --duration 30` (`node:http`, sans dépendance) : débit, répartition des codes, latences p50/p95/p99 ; sort en erreur si des 5xx apparaissent. À lancer **contre un environnement de test**, avec les limiteurs adaptés (`RATE_LIMIT_DEFAULT` élevé), sur des routes représentatives (catalogue, packs, `sync/pull` avec jeton `--token`). Les résultats d'une machine de développement ne disent rien de la capacité d'une production.

## 7. Mise à jour et versions
Node 22 LTS ; épingler l'image de base par condensat ; reconstruire régulièrement pour les correctifs de sécurité ; consulter les avis de sécurité de Node. Le module `node:sqlite` est encore signalé « expérimental » par Node : prévoir la migration vers PostgreSQL (voir `ARCHITECTURE.md`) avant une exploitation à grande échelle.
