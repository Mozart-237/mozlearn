// Point d'entrée pour `node --test tests/` : Node 22 ne sait pas exécuter un dossier, il le résout comme un module
// (tests/index.js). On charge ici chaque fichier *.test.mjs. `node --test tests/*.test.mjs` fonctionne aussi.
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
for (const f of readdirSync(dir).filter((n) => n.endsWith('.test.mjs')).sort()) await import(pathToFileURL(join(dir, f)).href);
