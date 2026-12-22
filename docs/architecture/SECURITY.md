# Sécurité

Périmètre : serveur de référence (`server/`), back-office, et leurs exigences de déploiement. Ce document décrit ce qui est **implémenté et testé** et ce qui reste à la charge de l'exploitant. Il ne constitue pas un audit de sécurité : un test d'intrusion externe est une étape de la feuille de route avant tout lancement public.

## 1. Chiffrement

| Sujet | Implémenté | À faire à l'exploitation |
|---|---|---|
| En transit | Le serveur parle HTTP ; en-tête HSTS posé en production ou derrière un proxy HTTPS | **Terminer TLS 1.2+ au reverse proxy / CDN** ; ne jamais exposer le port 8080 en clair sur Internet |
| Mots de passe | Aucun : connexion par OTP | — |
| Codes OTP | Jamais stockés : HMAC-SHA256 avec poivre (`OTP_PEPPER`) ; comparaison à temps constant | Fournisseur SMS/e-mail de confiance (le code transite par lui) |
| Jetons d'accès | HMAC-SHA256, expiration 15 min, rotation de secrets (`TOKEN_SECRETS` : le premier signe, tous vérifient) | Générer les secrets (32 octets aléatoires) ; rotation planifiée |
| Refresh | Aléatoire 256 bits, seul le hachage SHA-256 est stocké ; rotation à chaque usage ; **rejeu = session révoquée** | — |
| Reçus de paiement | Signés HMAC (`RECEIPT_SECRET`) | — |
| Au repos | Base SQLite non chiffrée par le serveur | **Chiffrement du volume/disque** (LUKS, chiffrement du fournisseur), sauvegardes chiffrées (GPG/age) hors site ; en cible, chiffrement géré par PostgreSQL/stockage objets |
| Données sensibles | Numéros de paiement jamais stockés (2 derniers chiffres) ; jeton push stocké en clair (nécessaire à l'envoi) | Évaluer le chiffrement applicatif des jetons push |

## 2. Gestion des accès (RBAC)

Rôles : `learner`, `author`, `reviewer`, `publisher`, `moderator`, `support`, `admin` (`server/src/security.mjs`, tableau `PERMISSIONS`). Principes :
* **Refus par défaut** : une route d'administration déclare une permission ; sans elle, 403. Les droits sont relus en base à chaque requête (un rôle retiré ou un compte suspendu agit immédiatement).
* **Séparation des tâches** (testée) : un auteur ne relit pas son travail ; il faut **deux relecteurs distincts** puis un éditeur différent des relecteurs et de l'auteur ; une donnée de catalogue ne se valide pas par son éditeur ; un tuteur ne se vérifie pas lui-même ; seul l'admin exécute remboursements et réconciliation.
* **Amorçage** : `ADMIN_EMAILS` donne le rôle admin à la première connexion ; ensuite tout passe par le back-office. Garder cette liste courte, la vider après amorçage.
* Coordonnées des utilisateurs **masquées** pour support et modération ; visibles de l'admin seulement.
* Les routes de l'application n'acceptent jamais un rôle ou un statut venant du client : `verification` d'un tuteur, `status` d'un message, `entitlements`, reçus, consentements parentaux sont **écrits par le serveur uniquement** (la synchro les refuse : `server_owned`).
* Sessions : limite de sessions simultanées (3 par défaut), déconnexion à distance **immédiate**, déconnexion forcée par l'admin, suspension de compte.

## 3. Audit

* Table `audit_log` **chaînée par hachage** : chaque ligne contient `SHA-256(hash précédent | ts | acteur | action | cible | détail)`. `GET /v1/admin/audit/verify` détecte toute modification ou suppression intermédiaire (testé).
* Sont journalisés : création/édition/relecture/validation/publication de contenus, licences, rôles, suspensions, remboursements, réconciliations, modération, vérification de tuteurs, flags, plans, import, création de compte, effacement, rejeu de jeton de refresh.
* **Limite** : un attaquant maître de la base peut recalculer toute la chaîne. Pour une garantie forte : exporter périodiquement le dernier hash vers un support externe (ticket signé, stockage WORM).
* Journaux applicatifs : lignes JSON sur la sortie standard ; les clés `email`, `phone`, `code`, `token`, `authorization`, `body`, `signature`, `name`, `contact`, `ip` sont masquées ; les adresses IP ne sont **jamais** journalisées (seule une empreinte tronquée alimente `abuse_events`). Les requêtes ne journalisent que méthode, route (modèle), statut, durée.

## 4. Protection des entrées et du transport

* Validation stricte de chaque corps (types, longueurs, expressions régulières, listes de valeurs) → `400 invalid` + nom du champ ; corps JSON limité à 1 Mo (12 Mo pour l'import) ; `413` au-delà.
* Requêtes SQL **toutes paramétrées**.
* Limitation de débit par adresse et par classe de route (`default` 240/min, `auth` 20/min, `write` 120/min), plafonds par cible OTP (5/heure, 60 s entre deux envois, 5 essais), 429 + `Retry-After`. Chaque 429, OTP erroné, signature de webhook invalide, rejeu de jeton, écart de paiement alimente `abuse_events` (écran « Détection d'abus »).
* En-têtes : `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Resource-Policy`, CSP `default-src 'none'` pour l'API ; CSP stricte pour le back-office (`script-src 'self'`, aucun script ni style en ligne), `Cache-Control: no-store` sur l'API, HSTS.
* CORS : liste blanche explicite (`CORS_ORIGINS`), vide par défaut.
* Back-office : jeton en `sessionStorage` (disparaît avec l'onglet), aucune injection HTML (construction DOM par `textContent`), pas de bibliothèque externe, chemins statiques normalisés (traversée refusée, testé).
* Webhook de paiement : signature HMAC `t=<s>,v1=<hex>` sur le **corps brut**, tolérance 5 min (anti-rejeu), comparaison à temps constant, idempotence par `eventId`, montant et devise comparés à la commande.
* Secrets : uniquement par variables d'environnement ; en production, un secret manquant **empêche le démarrage** ; `OTP_PROVIDER=console` est refusé en production.
* Conteneur : image Alpine minimale, utilisateur non privilégié, système de fichiers en lecture seule, `no-new-privileges`, capacités retirées.

## 5. Modèle de menaces (STRIDE simplifié)

| Menace | Scénario | Parade implémentée | Risque résiduel / action |
|---|---|---|---|
| Usurpation | Deviner un OTP ; réutiliser un OTP ; voler un refresh | 6 chiffres aléatoires `randomInt`, 5 essais, 10 min, usage unique, rotation + détection de rejeu | Interception SIM/SMS : proposer l'e-mail, surveiller l'`otp_failed` |
| Falsification | Forger un jeton ou un reçu ; modifier le corps d'un webhook | HMAC, secrets distincts, signature sur corps brut | Fuite de secret : rotation documentée |
| Répudiation | « Je n'ai pas validé ce contenu » | Audit chaîné + acteur | Export hors site du dernier hash |
| Divulgation | Lire les données d'un autre élève ; coordonnées exposées ; journaux | Filtrage par `user_id` sur chaque requête, 404 pour l'inexistant ou l'étranger, masquage, journaux sans PII | Tests d'intrusion à planifier |
| Déni de service | Inondation de requêtes OTP/synchro ; pic de concours | Limiteurs, corps bornés, lots plafonnés, CDN, instances sans état | Limiteur local à un processus : Redis en multi-instances |
| Élévation | Un apprenant s'attribue un droit premium ou le statut « vérifié » | Aucune route d'octroi : seul un webhook signé ou la réconciliation crée un droit ; `server_owned` dans la synchro ; RBAC | — |
| Fraude au paiement | Rejeu de webhook, montant modifié, confirmation après annulation | `event_id` unique, `payment_id` UNIQUE sur `entitlements`, comparaison montant/devise, état « annulé » non confirmable, signalement `payment_after_cancel` | Surveiller la réconciliation et les écarts |
| Abus de contenu | Spam, coordonnées d'un mineur, harcèlement | Modération automatique + signalements + escalade, pseudonymes générés par le serveur | Liste de mots à définir (`MODERATION_WORDS`), équipe de modération requise |
| Abus de l'IA | Épuisement du budget | Quota quotidien, cache des questions isolées, journal sans contenu | Fournisseur non branché |
| Atteinte à la vie privée des mineurs | Messagerie ou publication par un enfant | Âge requis, accord parental vérifié côté serveur (OTP envoyé au parent), retrait par le parent, tuteur/mentor adulte uniquement | Vérification d'identité du parent non assurée : voir `COMPLIANCE.md` |
| Chaîne d'approvisionnement | Dépendance npm compromise | **Zéro dépendance** côté serveur et back-office | Image de base : épingler le condensat, scanner |

## 6. Ce qui n'est pas fait (liste honnête)
* Pas de WAF, pas de détection d'intrusion, pas de rotation automatique des secrets.
* Pas d'authentification multifacteur pour les comptes d'administration (l'OTP e-mail est le seul facteur) : à ajouter avant la mise en production, ou restreindre le back-office par VPN / liste d'adresses du reverse proxy.
* Pas de vérification de force brute côté back-office au-delà des limiteurs d'authentification.
* Pas de signature des packs côté serveur (l'intégrité repose sur le SHA-256 du manifeste servi en HTTPS) : une signature asymétrique du manifeste est une amélioration prévue.
* Pas de test d'intrusion ni de revue par un tiers.
