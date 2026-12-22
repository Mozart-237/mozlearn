# Contrat serveur du lot h : packs téléchargeables

Principe : le contenu lourd (annales PDF, corrigés, cours, QCM) reste **sur le serveur** ; l'application ne le télécharge que sur demande
de l'utilisateur. Tant que `extra.apiUrl` n'est pas configuré, `MockPackTransport` fournit des packs factices (`simulation: true`).
Interface : `PackTransport` (`features/packs/types.ts`) ; implémentation : `HttpPackTransport` (`features/packs/transport.ts`, `integrations/http.ts`).
Authentification facultative : `Authorization: Bearer <token>`. Erreurs : 401/403 `unauthorized`, 404 inconnu, 429 `rate_limited`, 5xx `unavailable`.

## GET /v1/packs
Catalogue. Réponse 200 :
```json
{ "packs": [ {
  "id": "ise-maths-fr", "scope": "subject", "scopeId": "mathematiques", "examId": "ise",
  "title": "ISE — Mathématiques", "lang": "fr", "version": 3, "sizeBytes": 18400000,
  "checksum": "<sha256 hex>", "url": "/v1/packs/ise-maths-fr", "includes": ["lessons","qcm","annales","corrections"],
  "updatedAt": "2026-12-01", "priority": 10, "stars": 5
} ] }
```
`checksum` = SHA-256 (hex minuscule) de la **concaténation des `sha256` des fichiers du manifeste, dans l'ordre du manifeste** (texte hex, UTF-8).
`includes` ⊂ `lessons qcm flashcards annales corrections mindmaps media`. `stars` : 5 puis 4 sont téléchargés en premier. `priority` : plus petit d'abord.

## GET /v1/packs/{id}/manifest
```json
{ "id": "ise-maths-fr", "version": 3, "main": "pack.json",
  "files": [ { "path": "pack.json", "size": 912345, "sha256": "<hex>" }, { "path": "media/fig-1.svg", "size": 4021, "sha256": "<hex>" } ] }
```
`main` : fichier JSON `mozlearn-pack` (docs/PACK_FORMAT.md), importé par `importPack` (lot c1) une fois le pack complet et vérifié.
`path` : relatif, sans `..`, sans `/` initial (sinon l'application refuse le pack). Recommandation : fichiers de 20 Mo maximum (vérification en mémoire).

## GET /v1/packs/{id}/files/{path}?v={version}
Contenu du fichier. **Doit supporter `Range: bytes=start-end`** (réponse 206 + `Content-Range: bytes start-end/total`, fin incluse) pour la reprise.
Un 200 complet est toléré (l'application découpe) mais coûte des données. Le fichier servi pour `v` doit correspondre au `sha256` du manifeste de cette version.

## Mises à jour
Le catalogue annonce une `version` plus grande : le pack passe « Mise à jour disponible ». L'application compare les `sha256` par fichier et ne retélécharge que
les fichiers modifiés (les fichiers retirés du manifeste sont supprimés). Garder les anciennes versions de fichiers disponibles quelques jours (téléchargements en cours).

## Contrôles côté application
Chaque fichier : taille et SHA-256 vérifiés (expo-crypto) ; pack entier : `checksum` du catalogue. Échec : fichier supprimé, rien n'est installé ni importé.
