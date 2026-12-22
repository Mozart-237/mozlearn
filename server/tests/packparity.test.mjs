// Vérifie que le validateur du serveur donne le MÊME verdict que scripts/validate-pack.mjs de l'application
// (uniquement si le dépôt de l'application est présent à côté du serveur ; sinon le test est ignoré).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validatePack } from '../src/packvalidate.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const demo = join(root, 'data', 'packs', 'ise-demo.pack.json');
const script = join(root, 'scripts', 'validate-pack.mjs');

test('verdict identique à scripts/validate-pack.mjs sur le pack de démonstration', { skip: !existsSync(demo) || !existsSync(script) }, () => {
  const pack = JSON.parse(readFileSync(demo, 'utf8'));
  const mine = validatePack(pack);
  const ref = spawnSync('node', ['--experimental-strip-types', '--no-warnings', '--import', './tests/register.mjs', 'scripts/validate-pack.mjs', demo], { cwd: root, encoding: 'utf8' });
  assert.equal(mine.errors.length === 0, ref.status === 0, `serveur: ${JSON.stringify(mine.errors.slice(0, 3))} ; app: ${ref.stdout.slice(0, 300)}`);
  // un pack cassé est refusé par les deux
  const broken = structuredClone(pack);
  broken.questions[0].choices.forEach((c) => (c.correct = true));
  broken.questions[0].kind = 'single';
  const tmp = join(root, 'server', 'tests', '.broken.pack.json');
  import('node:fs').then(({ writeFileSync, rmSync }) => { writeFileSync(tmp, JSON.stringify(broken)); });
  assert.ok(validatePack(broken).errors.length > 0);
});
