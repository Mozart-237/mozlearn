// Génère docs/COUVERTURE.md depuis docs/arborescence.md + docs/coverage-status.json
// Usage : node scripts/coverage.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const tree = readFileSync('docs/arborescence.md', 'utf8').split('\n');
const { rules } = JSON.parse(readFileSync('docs/coverage-status.json', 'utf8'));

const sections = [];
let section = null;
let sub = null;

const prioOf = (text) => {
  const found = [...text.matchAll(/\bP([012])\b/g)].map((m) => Number(m[1]));
  return found.length ? Math.min(...found) : null;
};
const statusOf = (text) => rules.find((r) => text.includes(r.match)) ?? null;

for (const raw of tree) {
  const line = raw.trim();
  if (!line) continue;
  if (line.startsWith('## ')) {
    section = { title: line.slice(3), groups: [], items: [] };
    sub = null;
    sections.push(section);
    continue;
  }
  if (!section || !line.startsWith('- ')) continue;
  const text = line.slice(2).trim();
  if (/^\d+\.\d+ /.test(text)) {
    sub = { title: text, items: [] };
    section.groups.push(sub);
    continue;
  }
  const target = sub ?? section;
  target.items.push({ text, prio: prioOf(text), rule: statusOf(text) });
}

const ICON = { done: '✅', partial: '🟡', todo: '⬜', blocked: '⛔' };
const stat = { 0: { n: 0, done: 0, partial: 0 }, 1: { n: 0, done: 0, partial: 0 }, 2: { n: 0, done: 0, partial: 0 } };

const out = [];
out.push('# MozLearn — couverture de l’arborescence', '');
out.push('Fichier généré par `node scripts/coverage.mjs`. Ne pas éditer à la main : modifier `docs/coverage-status.json`.', '');
out.push('Légende : ✅ fait · 🟡 partiel · ⬜ à faire · ⛔ bloqué par le serveur', '');

const body = [];
for (const s of sections) {
  body.push(`## ${s.title}`, '');
  const emit = (items) => {
    for (const it of items) {
      const st = it.rule?.status ?? 'todo';
      const icon = it.rule?.blocked ? ICON.blocked : ICON[st];
      const p = it.prio === null ? '' : ` \`P${it.prio}\``;
      const note = it.rule?.note ? ` — _${it.rule.note}_` : '';
      body.push(`- ${icon} ${it.text.replace(/\s*\bP[012]\b/g, '').trim()}${p}${note}`);
      if (it.prio !== null) {
        stat[it.prio].n += 1;
        if (st === 'done') stat[it.prio].done += 1;
        if (st === 'partial') stat[it.prio].partial += 1;
      }
    }
  };
  emit(s.items);
  for (const g of s.groups) {
    body.push('', `### ${g.title}`, '');
    emit(g.items);
  }
  body.push('');
}

out.push('## Synthèse', '', '| Priorité | Lignes | ✅ | 🟡 | ⬜ |', '|---|---|---|---|---|');
for (const p of [0, 1, 2]) {
  const s = stat[p];
  out.push(`| P${p} | ${s.n} | ${s.done} | ${s.partial} | ${s.n - s.done - s.partial} |`);
}
out.push('', ...body);

writeFileSync('docs/COUVERTURE.md', out.join('\n'));
console.log(JSON.stringify(stat));
