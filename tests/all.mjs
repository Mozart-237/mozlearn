// Lance tous les tests : node tests/all.mjs
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const files = ['run.mjs', 'db.mjs', 'structure.mjs', 'foundation.mjs', ...readdirSync('tests').filter((f) => /^wp_.+\.mjs$/.test(f)).sort()];
let failed = 0;
for (const f of files) {
  const r = spawnSync('node', ['--experimental-strip-types', '--no-warnings', '--import', './tests/register.mjs', `tests/${f}`], { encoding: 'utf8' });
  const last = (r.stdout.trim().split('\n').pop() ?? '').slice(0, 120);
  console.log(r.status === 0 ? '✔' : '✘', f, '-', last);
  if (r.status !== 0) { failed += 1; console.log(r.stdout.slice(-1500), r.stderr.slice(-1500)); }
}
// Serveur de référence (dossier server/, Node >= 22 sans dépendance) : mêmes exigences, lancé en dernier
if (process.env.SKIP_SERVER_TESTS !== '1') {
  const r = spawnSync('node', ['--test', 'tests/'], { cwd: 'server', encoding: 'utf8' });
  const lines = r.stdout.split('\n');
  const pick = (k) => (lines.find((l) => l.startsWith(`# ${k} `)) ?? '').replace(`# ${k} `, '');
  console.log(r.status === 0 ? '✔' : '✘', 'server/tests', `- ${pick('pass')} réussis, ${pick('fail')} en échec`);
  if (r.status !== 0) { failed += 1; console.log(r.stdout.slice(-1500), r.stderr.slice(-800)); }
}
console.log(failed ? `${failed} fichier(s) en échec` : 'TOUS LES TESTS PASSENT');
process.exit(failed ? 1 : 0);
