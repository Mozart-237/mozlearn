// Contrôles de structure : migrations uniques, i18n identique dans les 4 langues, routes du hub, seeds.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MIGRATIONS } from '../db/migrations.ts';
import { MODULES } from '../db/modules/index.ts';
import { getMessages } from '../i18n/index.ts';
import { HUB_ENTRIES } from '../features/hub/registry.ts';

let n = 0;
const step = (name, fn) => { fn(); n += 1; console.log('ok -', name); };

step('migrations : numéros uniques et strictement croissants', () => {
  const v = MIGRATIONS.map((m) => m.version);
  assert.equal(new Set(v).size, v.length, 'numéro de migration en double');
  assert.deepEqual(v, [...v].sort((a, b) => a - b));
});

step('modules : plage de versions respectée', () => {
  MODULES.forEach((m, i) => {
    const lo = 10 + i * 10;
    for (const mig of m.migrations) {
      assert.ok(mig.version >= lo && mig.version < lo + 10, `${m.id} : version ${mig.version} hors plage ${lo}-${lo + 9}`);
    }
  });
});

function paths(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? paths(v, `${prefix}${k}.`) : [`${prefix}${k}`]);
}
step('i18n : mêmes clés en fr, en, ar, pt', () => {
  const ref = paths(getMessages('fr')).sort();
  for (const lang of ['en', 'ar', 'pt']) {
    const got = paths(getMessages(lang)).sort();
    const missing = ref.filter((k) => !got.includes(k));
    const extra = got.filter((k) => !ref.includes(k));
    assert.deepEqual({ missing: missing.slice(0, 10), extra: extra.slice(0, 10) }, { missing: [], extra: [] }, `langue ${lang}`);
  }
});

function routeExists(route) {
  const clean = route.split('?')[0].replace(/^\//, '');
  const base = join('app', clean);
  if (existsSync(`${base}.tsx`) || existsSync(join(base, 'index.tsx'))) return true;
  // routes dynamiques : [id].tsx dans le dossier parent
  const parent = join('app', clean.split('/').slice(0, -1).join('/'));
  return existsSync(parent) && readdirSync(parent).some((f) => /^\[.+\]\.tsx$/.test(f));
}
step('hub : chaque entrée pointe vers un écran existant', () => {
  const ids = HUB_ENTRIES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'identifiant de hub en double');
  const t = getMessages('fr');
  for (const e of HUB_ENTRIES) {
    assert.ok(routeExists(e.route), `route introuvable : ${e.route} (${e.id})`);
    assert.ok(e.title(t), `titre vide : ${e.id}`);
  }
});

step('routes : aucun doublon de chemin (fichier et dossier index)', () => {
  const seen = new Map();
  const walk = (dir, rel = '') => {
    for (const f of readdirSync(dir)) {
      const full = join(dir, f);
      if (statSync(full).isDirectory()) { walk(full, `${rel}/${f}`); continue; }
      if (!f.endsWith('.tsx') || f === '_layout.tsx') continue;
      let route = `${rel}/${f.replace(/\.tsx$/, '')}`.replace(/\/index$/, '') || '/';
      route = route.replace(/\/\([^)]+\)/g, '') || '/';
      assert.ok(!seen.has(route), `route en double : ${route} (${seen.get(route)} et ${full})`);
      seen.set(route, full);
    }
  };
  walk('app');
});

step('poids : aucun fichier source > 120 Ko', () => {
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      if (['node_modules', '.git', 'tests', 'docs'].includes(f)) continue;
      const full = join(dir, f);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(tsx?|js)$/.test(f)) assert.ok(statSync(full).size < 120_000, `${full} trop lourd`);
    }
  };
  walk('.');
});

console.log(`${n} contrôles de structure réussis`);
