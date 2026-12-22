// Valide un pack de contenu JSON (format : docs/PACK_FORMAT.md) : structure, QCM, LaTeX des leçons.
// Usage : node --experimental-strip-types --no-warnings --import ./tests/register.mjs scripts/validate-pack.mjs pack.json [--strict]
// Code de sortie : 0 = valide, 1 = invalide, 2 = usage / fichier illisible.
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const strict = process.argv.includes('--strict');
if (!file) {
  console.error('Usage : node --experimental-strip-types --no-warnings --import ./tests/register.mjs scripts/validate-pack.mjs pack.json [--strict]');
  process.exit(2);
}
let pack;
try {
  pack = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`Lecture impossible : ${e.message}`);
  process.exit(2);
}
const { validatePack } = await import('../features/study/pack.ts');
const { validateLatex } = await import('../features/latex/validate.ts');
const res = validatePack(pack, { existingTopics: [], maxUnsupportedPerLesson: strict ? 0 : undefined });
// Les thèmes déjà présents dans l'app (hors pack) ne sont pas connus ici : on ne signale que les références orphelines
const errors = res.errors;
for (const e of errors) console.log(`ERREUR   ${e.path} : ${e.message}`);
for (const w of res.warnings) console.log(`AVERTIS. ${w.path} : ${w.message}`);
for (const l of pack.lessons ?? []) {
  if (l.format !== 'latex') continue;
  const r = validateLatex(l.body);
  console.log(`leçon ${l.id} : ${r.stats.blocks} blocs, ${r.stats.formulas} formules, ${r.unsupported.reduce((s, u) => s + u.count, 0)} commande(s) non gérée(s)`);
}
console.log(`${errors.length} erreur(s), ${res.warnings.length} avertissement(s) — ${JSON.stringify(res.counts)}`);
process.exit(errors.length ? 1 : 0);
