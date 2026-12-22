# Déploiement : brancher le serveur au monde réel

Le serveur de référence s'exécute tel quel (Node ≥ 22, aucune dépendance) mais **quatre intégrations externes** ne sont pas branchées : OTP (SMS/e-mail), paiements Mobile Money, IA, notifications push. Tant qu'elles ne le sont pas, l'application fonctionne en mode « simulation » signalé. Rien n'est à installer côté serveur : chaque fournisseur est un objet qui respecte une interface de `server/src/providers.mjs`, injecté à la création de l'application.

## 1. Démarrage local
```
cd server
node --test tests/                       # 52 tests
node src/index.mjs                       # développement : secrets éphémères, OTP « console »
OTP_CONSOLE_LOG=1 ADMIN_EMAILS=moi@exemple.org node src/index.mjs   # affiche les codes dans le journal (dev uniquement)
# back-office : http://127.0.0.1:8080/admin/
```
Côté application : renseigner `extra.apiUrl` (dans `app.json`) avec l'URL du serveur **sans** barre finale. Le serveur répond sur les chemins `/v1/...` et, pour les lots g/i/j, sur les mêmes chemins sans `/v1` (alias).

## 2. Étapes de mise en production (ordre recommandé)
1. **Hébergement** : choisir région et hébergeur (voir §9, localisation des données). Un hôte Linux avec Docker suffit pour un pilote.
2. **Domaine et TLS** : enregistrer `api.<domaine>` ; certificat Let's Encrypt (Caddy/Traefik/nginx en reverse proxy) ; rediriger HTTP→HTTPS ; poser `TRUST_PROXY=1`. Restreindre `/admin` et `/metrics` (liste d'adresses, VPN) en plus de l'authentification.
3. **Secrets** : créer `server/.env` à partir de `.env.example` (voir §8) ; ne jamais le versionner.
4. **Premier lancement** : `docker compose up -d --build` ; vérifier `/health`.
5. **Premier administrateur** : `ADMIN_EMAILS=<votre e-mail>` ; connexion sur `/admin` ; créer les rôles de l'équipe ; **vider `ADMIN_EMAILS`**.
6. **Brancher l'OTP** (§3), **les paiements** (§5), puis le reste ; faire un test réel par fournisseur.
7. **Plans** : créer les plans (prix, devise, durée) dans le back-office, écran « Paiements » : aucun prix n'est préconfiguré.
8. **Contenu** : licences → contenus → relecture → packs → publier (voir §10).
9. **Supervision et sauvegardes** : Prometheus/alertes, copie hors site chiffrée, test de restauration (`OPERATIONS.md`).
10. **Application** : générer les builds avec l'URL de production (§7).

## 3. OTP : SMS et e-mail
Interface (`providers.mjs`) :
```js
// OtpSender
async send({ kind: 'email'|'phone', to, code, purpose, lang }) -> { delivered: boolean }
```
À écrire : un adaptateur par fournisseur (ex. agrégateur SMS local ou international, WhatsApp Business, service d'e-mail transactionnel : Postmark, SES, Mailgun…), puis dans `src/index.mjs` : `createApp({ otpSender: new MonFournisseur(...) })` et `OTP_PROVIDER=<nom>`. Le message doit être court, dans la langue de l'utilisateur, et ne contenir **que** le code et sa durée (10 min).

À fournir : compte chez le fournisseur, identifiant d'expéditeur (sender ID) **enregistré** pour chaque pays (souvent exigé par les opérateurs), clés d'API, domaine d'envoi authentifié pour l'e-mail (SPF, DKIM, DMARC), budget de messages, plan de repli entre canaux. Prévoir : coûts SMS élevés pour une audience étudiante → privilégier l'e-mail et le canal WhatsApp quand possible, et conserver les limites (60 s, 5/heure) qui protègent le budget.

## 4. E-mail (hors OTP)
Aucun e-mail n'est envoyé par le serveur de référence en dehors de l'OTP : reçus, réponses de support et notifications sont journalisés ou affichés dans l'application. Pour envoyer des reçus par e-mail : brancher le même fournisseur et appeler l'adaptateur depuis `applyPaymentEvent` (après octroi).

## 5. Paiements Mobile Money
Interface :
```js
// PaymentProvider
async initiate({ payment, plan, phone }) -> { externalRef, state: 'pending'|'failed' }
async fetchStatus(externalRef)           -> { state: 'pending'|'confirmed'|'failed', amount?, currency? }   // réconciliation
async refund({ payment, reason })        -> { accepted: boolean }
```
Étapes :
1. Choisir un **agrégateur agréé** couvrant les pays visés (M-Pesa / mKesh / e-Mola au Mozambique, Orange Money, MTN MoMo, Airtel Money, Wave…). Contrat marchand, KYC de la société, compte de règlement.
2. Écrire l'adaptateur : `initiate` déclenche la demande de paiement (push USSD / lien) et renvoie la référence ; `fetchStatus` interroge l'API de l'agrégateur ; `refund` appelle son API de remboursement.
3. **Webhook** : l'agrégateur doit appeler `POST https://api.<domaine>/v1/webhooks/payments`. Le serveur attend un corps JSON `{ eventId, type: payment.confirmed|payment.failed|payment.refunded|payment.disputed, externalRef, amount, currency }` signé par `X-MozLearn-Signature: t=<secondes>,v1=<HMAC-SHA256 hex de "t.corps">`. Si l'agrégateur impose son propre format ou sa propre signature, placer **devant** le serveur une petite passerelle (ou une route d'adaptation) qui vérifie la signature de l'agrégateur, traduit le corps et re-signe avec `PAYMENT_WEBHOOK_SECRET`. Ne jamais désactiver la vérification de signature.
4. Programmer la **réconciliation** (écran « Paiements » ou tâche planifiée appelant `POST /v1/admin/payments/reconcile` avec un jeton de service) toutes les 15 min.
5. Tests sur le bac à sable de l'agrégateur : paiement réussi, échoué, expiré, double notification, notification après annulation, montant incorrect, remboursement. Les cas sont déjà couverts par `server/tests/payments.test.mjs` avec le fournisseur factice.

À fournir : contrat et identifiants marchands (production + bac à sable), secret de webhook, liste des opérateurs et devises par pays, grille tarifaire locale décidée par le propriétaire, conditions de remboursement, conformité fiscale/monétaire locale.

## 6. IA
```js
// AiProvider
async complete({ messages, lang, userId }) -> { text, model, sources? }   // lancer une Error pour refuser
```
À fournir : clé d'API d'un fournisseur de modèles, budget mensuel (le quota `AI_DAILY_QUOTA`/`AI_PREMIUM_QUOTA` et le cache sont déjà en place), consignes système et garde-fous pédagogiques (réponses citées, pas de fausse certitude), validation des sorties avec les schémas de `features/ai/validate.ts`. Les réponses restent « non relues » côté application.

## 7. Notifications push, stockage, stores
* **Push** : implémenter `NotificationSender` (FCM pour Android, APNs pour iOS) ; fournir projet Firebase, clé de service, certificats APNs. L'application doit aussi ajouter le paquet de notifications (non présent dans ses dépendances aujourd'hui, voir `docs/integration/k.md`).
* **Stockage objets / CDN** (quand les packs dépassent le volume raisonnable d'une base) : bucket S3-compatible, CDN, domaine `cdn.<domaine>`, clés d'accès en lecture/écriture limitées au bucket ; adapter `packs.publish` pour écrire l'objet (voir `ARCHITECTURE.md` §5).
* **Stores** : compte développeur Google Play (frais uniques) et Apple Developer (abonnement annuel) ; identifiants de signature (EAS : `eas.json`, `app.json` → `android.package = com.mozlearn.app`) ; fiches de magasin (textes fr/en/ar/pt, captures, classification d'âge), **politique de confidentialité publique** (URL obligatoire), déclaration des données collectées (section « Sécurité des données » de Google Play), réponse au questionnaire de classification (mineurs). Construire avec `extra.apiUrl` de production : `eas build -p android --profile production` (profil à ajouter, le dépôt n'a que `preview`). Le déploiement aux stores et les validations de publication ne peuvent pas être automatisés sans ces comptes.
* **Web / PWA** : voir `PWA.md`.

## 8. Variables d'environnement et secrets
| Variable | Rôle | Obligatoire en production |
|---|---|---|
| `TOKEN_SECRETS` (ou `TOKEN_SECRET`) | Signature des jetons d'accès (liste séparée par des virgules, le premier signe) | oui |
| `OTP_PEPPER` | Poivre du hachage des OTP | oui |
| `RECEIPT_SECRET` | Signature des reçus | oui |
| `PAYMENT_WEBHOOK_SECRET` | Signature des webhooks de paiement | oui (sinon le webhook répond 503) |
| `METRICS_TOKEN` | Jeton de `/metrics` | recommandé |
| `ADMIN_EMAILS` | Amorçage du premier administrateur | à vider ensuite |
| `CORS_ORIGINS` | Origines web autorisées | pour la PWA |
| `TRUST_PROXY` | `1` derrière un proxy de confiance | oui derrière proxy |
| `OTP_PROVIDER`, `AI_PROVIDER`, `PAYMENT_PROVIDER` | Choix des adaptateurs | oui |
| `MINOR_AGE`, `AI_*_QUOTA`, `RATE_LIMIT_*`, `MODERATION_WORDS`, `ACCESS_TTL_SEC`… | Réglages | selon pays |
Secrets propres à chaque fournisseur (clés SMS, agrégateur, IA, FCM) : variables supplémentaires lues par **votre adaptateur**, jamais dans le dépôt. Générer chaque secret : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## 9. Comptes et éléments à fournir (liste récapitulative)
- Hébergeur (région décidée avec le juriste), nom de domaine et gestion DNS, certificat TLS.
- Fournisseur SMS/WhatsApp (sender ID par pays) et e-mail transactionnel (domaine authentifié).
- Agrégateur Mobile Money (contrat marchand, clés prod + sandbox, secret de webhook), prestataire de carte éventuel.
- Fournisseur d'IA (clé, budget) — optionnel.
- Firebase (FCM) et Apple (APNs) pour le push — optionnel au départ.
- Comptes Google Play et Apple Developer, identifiants de signature, URL de politique de confidentialité et de CGU.
- Stockage externe chiffré pour les sauvegardes ; supervision (Prometheus/Grafana ou service géré).
- Licences signées pour chaque annale, équipe éditoriale (auteurs, relecteurs, éditeur), modérateurs, support.
- Textes juridiques validés (voir `COMPLIANCE.md`).

## 10. Mise en ligne du contenu
Écrans « Licences » → « Contenus » → « Packs » : créer la licence, rédiger/importer, soumettre, faire relire par **deux** personnes, valider, publier, puis « Publier un pack » (le serveur valide le pack, calcule les SHA-256 et la version). L'application télécharge via `GET /v1/packs`, vérifie chaque fichier et le checksum global, puis importe.
