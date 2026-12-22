# Conformité : cadre et liste de contrôle

> **Avertissement** : ce document est un cadre de travail et une liste de contrôle technique. Il **ne constitue pas un avis juridique** et **n'affirme aucune conformité validée**. Chaque point doit être confirmé par un juriste compétent dans chaque pays de lancement (et par l'autorité de protection des données lorsque la loi l'exige). Les mesures techniques listées « en place » sont des *moyens* qui aident à satisfaire des exigences, pas des garanties de conformité.

## 1. Textes de référence (à faire valider)

| Texte | Pourquoi il est pertinent | Statut |
|---|---|---|
| **Convention de l'Union africaine sur la cybersécurité et la protection des données à caractère personnel (Malabo, 2014)** | Cadre continental : principes de licéité, finalité, minimisation, sécurité, droits des personnes, autorité de protection | À analyser avec un juriste : l'état de ratification varie selon les pays ; la convention n'est pas directement applicable partout |
| **RGPD (UE)** | Applicable si des personnes dans l'UE sont concernées ou si l'hébergement/éditeur est dans l'UE ; référence mondiale (art. 8 : âge de consentement numérique 13–16 ans selon l'État) | À qualifier selon la structure juridique de l'éditeur |
| **Lois nationales** (ex. Mozambique, Angola, Sénégal, Côte d'Ivoire, Maroc, Nigeria NDPA 2023, Afrique du Sud POPIA, Kenya DPA 2019, etc.) | Obligations propres : déclaration/autorisation préalable, localisation des données, âge de la majorité numérique, représentant local | **À instruire pays par pays avant lancement.** Aucune conclusion n'est tirée ici |

Principe retenu pour la conception : appliquer le **plus protecteur** des régimes pertinents par défaut, et le rendre paramétrable (par ex. `MINOR_AGE`).

## 2. Cartographie des données (état du serveur de référence)

| Donnée | Finalité | Base | Durée de conservation proposée | Où |
|---|---|---|---|---|
| E-mail / téléphone | Authentification, récupération de compte | Contrat | Durée du compte | `users` |
| Année de naissance | Déterminer le statut de mineur | Obligation / intérêt légitime | Durée du compte | `users.birth_year` |
| Sessions (appareil, libellé, dernière activité) | Sécurité, déconnexion à distance | Contrat / sécurité | Expiration du refresh (30 j) | `sessions` |
| Données de synchro (progression, notes) | Service | Contrat | Durée du compte | `sync_records` |
| Paiements (plan, montant, état, 2 derniers chiffres du numéro) | Facturation, réconciliation | Contrat / obligation comptable | Durée légale comptable (à fixer par pays) | `payments` |
| Analytique d'usage (pseudonyme local, événements agrégables) | Amélioration | **Consentement** | À fixer (ex. 13 mois) ; purge à implémenter | `analytics_events` |
| Messages communautaires | Service | Contrat | Durée du compte ; suppression à l'effacement | `posts` |
| Journal d'audit | Sécurité, redevabilité | Intérêt légitime | À fixer (ex. 12–24 mois) | `audit_log` |
| Journaux applicatifs | Exploitation | Intérêt légitime | 30 jours, sans donnée personnelle | sortie standard |

Aucune donnée n'est collectée « au cas où ». Les journaux ne contiennent ni e-mail, ni téléphone, ni code, ni jeton, ni adresse IP.

## 3. Droits des personnes : état technique

| Droit | Mise en œuvre | Reste à faire |
|---|---|---|
| Accès / portabilité | `GET /v1/me/export` (JSON) | Étendre l'export aux tables ajoutées ; procédure de demande par le support |
| Effacement | `DELETE /v1/me` supprime compte, synchro, consentements, messages, notifications, liens parentaux ; paiements conservés **sans numéro** | Décider avec un juriste de la durée de conservation comptable ; purger les sauvegardes dans leur cycle de rotation (14 jours) et le documenter |
| Rectification | `PUT /v1/me` | — |
| Retrait du consentement | `PUT /v1/consents/:finalité`, effet immédiat sur la collecte analytique | Purge des événements déjà collectés (ils sont rattachés à un pseudonyme local, non au compte) |
| Information, bases légales, CGU, politique de confidentialité | Hors serveur | Rédaction juridique ; l'application doit les afficher avant toute collecte |
| Notification d'incident | Journal d'audit, procédure `OPERATIONS.md` | Délais légaux (72 h RGPD ; variables ailleurs) et contacts de l'autorité à renseigner |

## 4. Protection des mineurs

Mesures **implémentées côté serveur** (jamais décidées par le client) :
1. L'âge (année de naissance) est requis avant toute fonction sociale ; il est **verrouillé** une fois saisi (`birth_year_locked`) : une modification passe par le support.
2. Le statut mineur retient le cas le plus protecteur (âge minimal possible d'après l'année de naissance) et dépend de `MINOR_AGE` (défaut 16 ; **à fixer par pays**).
3. **Accord parental vérifié** : le code est envoyé au contact du parent (jamais à l'enfant), l'enfant ne peut pas saisir son propre contact ; l'accord est stocké (`guardian_links`) ; le parent peut le retirer, ce qui coupe immédiatement l'accès aux fonctions concernées et retire les consentements facultatifs.
4. Sans accord vérifié, un mineur ne peut pas : publier ou écrire (communauté, tutorat), réserver un tuteur, payer, rejoindre une classe, consentir à l'analytique, envoyer des données d'analytique en étant authentifié.
5. Un mineur ne peut être ni tuteur, ni mentor, ni créer une classe.
6. Les pseudonymes communautaires sont générés par le serveur (`Membre-xxxxxx`), sans lien avec l'identité ; les messages contenant coordonnées ou liens sont retenus pour revue humaine.
7. Le parent lié voit uniquement la progression de ses enfants dans leurs classes.

**Limites à traiter avant lancement** : la vérification qu'une personne est bien le parent/tuteur légal n'est pas assurée (l'OTP prouve la possession d'un contact, pas la filiation) ; prévoir un mécanisme adapté (justificatif, école, agent de proximité) et une validation juridique du niveau de preuve exigé par pays. Le contrôle d'âge repose sur une déclaration.

## 5. Licences des annales et contenus tiers

* Les annales appartiennent à des organismes (ministères, universités, éditeurs). **Aucun PDF n'est stocké** : le pack contient un index (`annales[]`) avec liens `https://`.
* Le **registre des licences** (`/v1/admin/licenses`, écran « Licences ») enregistre titulaire, périmètre, période de validité, justificatif. Une annale **ne peut pas être publiée** sans licence valide, et un pack qui en contient une dont la licence a expiré est **refusé** à la construction (`license_invalid`).
* Toute leçon, annale ou programme publié cite au moins une source (blocage `sources_missing`).
* Procédure recommandée : obtenir un accord écrit avant tout import ; conserver le justificatif (`evidenceUrl`) ; renouveler avant l'échéance ; retirer immédiatement un contenu contesté (`archive`, `withdraw`).
* L'application n'affiche jamais « officiel » pour une donnée non vérifiée (`verified = 0`).

## 6. Contenus générés par IA
Marqués « non relus » tant qu'aucune double relecture humaine n'a eu lieu ; la provenance (`model`, `date`) est conservée dans le pack (`generated.by = "ai"`). Le fournisseur IA par défaut refuse : aucune réponse n'est inventée.

## 7. Liste de contrôle avant lancement dans un pays
- [ ] Avis juridique local (protection des données, droit de la consommation, éducation, paiements/monnaie électronique).
- [ ] Déclaration / autorisation auprès de l'autorité de protection des données si requise ; désignation d'un représentant ou DPO si requis.
- [ ] Localisation des données : l'hébergement respecte-t-il une exigence locale ? (voir `DEPLOYMENT.md`, choix de région)
- [ ] `MINOR_AGE` fixé pour le pays ; mécanisme de preuve d'autorité parentale validé.
- [ ] CGU, politique de confidentialité, mentions, bannière de consentement rédigées et traduites (fr, en, ar, pt).
- [ ] Contrats de sous-traitance (hébergeur, SMS, paiements, IA) avec clauses de protection des données et transferts internationaux encadrés.
- [ ] Registre des traitements, analyse d'impact (mineurs, données à grande échelle) réalisés.
- [ ] Durées de conservation fixées et purges automatisées (analytique, audit, sauvegardes).
- [ ] Procédure de réponse aux demandes de droits et d'incident testée.
- [ ] Licences des annales signées pour chaque annale publiée ; sources vérifiées.
- [ ] Prestataire de paiement agréé localement ; conditions de remboursement affichées.
- [ ] Accessibilité et mentions obligatoires (arabe, lecture de droite à gauche) vérifiées.
