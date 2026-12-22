// Tests du lot l : matières en structure, formats, gabarits de documents, guide de frais, typologie des erreurs, préparation physique.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import * as L from '../features/lotl/logic.ts';
import * as R from '../features/lotl/repository.ts';
import * as E from '../features/scoring/errors.ts';
import { MIGRATIONS } from '../db/migrations.ts';
import { getMessages } from '../i18n/index.ts';
import { HUB_ENTRIES } from '../features/hub/registry.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u1','u','fr',0,0)");
await setSetting(db, 'current_user_id', 'u1');

await step('migrations 180-182 créées, seeds vides', async () => {
  assert.deepEqual(MIGRATIONS.filter((m) => m.version >= 180 && m.version < 190).map((m) => m.version), [180, 181, 182]);
  for (const t of ['l_doc_drafts', 'l_fee_notes', 'l_physical_log', 'l_error_override']) assert.ok(await db.getFirstAsync('SELECT name FROM sqlite_master WHERE name = ?', [t]), t);
  const { module_l } = await import('../db/modules/wp_l.ts');
  assert.equal(module_l.seeds.length, 0);
  for (const u of module_l.userTables) await db.getAllAsync(`SELECT * FROM ${u.table} WHERE ${u.where}`, ['u1']);
});
await step('matières : structure sans contenu inventé, packs comptés', async () => {
  assert.equal(L.L_SUBJECTS.length, 4);
  const ov = await R.subjectOverview(db, 'fr');
  assert.equal(ov.length, 4);
  assert.ok(ov.every((s) => s.packs === 0));
  assert.ok(ov.find((s) => s.id === 'law').subjects.length >= 1, 'matières de droit présentes en base');
  const verified = await db.getFirstAsync("SELECT COUNT(*) AS n FROM exams WHERE verified = 1");
  assert.equal(verified.n, 0);
});
await step('formats : PDF jamais dans l’app, vidéo sans lecteur', () => {
  assert.equal(L.formatsByAvail('pack_no_player').length, 1);
  assert.ok(L.L_FORMATS.every((f) => f.id !== 'pdf'));
  assert.ok(L.formatsByAvail('pack').some((f) => f.id === 'annales'));
});
await step('documents : gabarit vide, champs manquants, brouillon par utilisateur', async () => {
  const t = getMessages('fr').wp_l;
  const labels = Object.fromEntries(L.DOC_FIELDS.letter.map((k) => [k, t['df' + k[0].toUpperCase() + k.slice(1)]]));
  assert.ok(L.DOC_FIELDS.letter.every((k) => labels[k]), 'libellés présents');
  assert.equal(L.missingFields('letter', {}).length, L.DOC_FIELDS.letter.length);
  assert.ok(L.renderDoc('letter', {}, labels).includes('[Nom et prénom]'));
  assert.equal(L.docProgress('letter', { fullName: 'A', place: 'B' }).toFixed(2), (2 / 7).toFixed(2));
  await R.saveDraft(db, 'u1', 'letter', { fullName: 'Test' });
  await R.saveDraft(db, 'u1', 'letter', { fullName: 'Test 2', place: 'X' });
  assert.deepEqual(await R.getDraft(db, 'u1', 'letter'), { fullName: 'Test 2', place: 'X' });
  assert.equal((await db.getFirstAsync("SELECT COUNT(*) AS n FROM l_doc_drafts")).n, 1);
  assert.deepEqual(L.parseFields('pas du json'), {});
});
await step('frais : validation, suivi, reçu, aucun montant prérempli', async () => {
  assert.equal((await R.addFee(db, 'u1', { examLabel: 'x' })).reason, 'exam');
  assert.equal((await R.addFee(db, 'u1', { examLabel: 'Concours test', paidOn: '12/12/2026' })).reason, 'date');
  const r = await R.addFee(db, 'u1', { examLabel: 'Concours test', amountText: '', paidOn: '2026-12-01' }); assert.ok(r.ok);
  let rows = await R.listFees(db, 'u1');
  assert.equal(rows.length, 1); assert.equal(rows[0].amountText, null); assert.equal(L.feeComplete(rows[0]), false);
  await R.toggleReceipt(db, 'u1', rows[0].id);
  rows = await R.listFees(db, 'u1'); assert.equal(L.feeComplete(rows[0]), true);
  await R.deleteFee(db, 'u1', rows[0].id); assert.equal((await R.listFees(db, 'u1')).length, 0);
  assert.equal(L.FEE_STEPS.length, 6);
});
await step('erreurs : catégories d’après lacune, temps, étourderie', () => {
  const base = { answerId: 'a', topicId: 't', isCorrect: false, blank: false, timeMs: 30000, expectedMs: 30000, topicMastery: 0.8 };
  assert.equal(E.categorizeAnswer({ ...base, topicMastery: 0.2 }), 'gap');
  assert.equal(E.categorizeAnswer({ ...base, timeMs: 60000 }), 'time');
  assert.equal(E.categorizeAnswer({ ...base, timeMs: 5000 }), 'careless');
  assert.equal(E.categorizeAnswer(base), 'careless');
  assert.equal(E.categorizeAnswer({ ...base, isCorrect: true }), null);
  assert.equal(E.categorizeAnswer({ ...base, blank: true }), null);
  assert.equal(E.categorizeAnswer({ ...base, topicMastery: null }), null, 'données insuffisantes : pas de devinette');
  const s = E.summarizeCategories(['gap', 'gap', 'time', null]);
  assert.deepEqual(s, { careless: 0, gap: 2, time: 1 });
  assert.equal(E.dominantCategory(s), 'gap'); assert.equal(E.dominantCategory({ careless: 0, gap: 0, time: 0 }), null);
});
await step('erreurs : depuis les tentatives en base, correction manuelle', async () => {
  const q = await db.getFirstAsync('SELECT id, topic_id FROM questions LIMIT 1');
  assert.ok(q, 'une question de démonstration existe');
  await db.runAsync("INSERT INTO attempts (id, user_id, kind, started_at, status) VALUES ('at1','u1','practice',1,'submitted')");
  await db.runAsync("INSERT INTO attempt_answers (id, attempt_id, question_id, answer, is_correct, time_ms, answered_at) VALUES ('aa1','at1',?, 'x', 0, 5000, 10)", [q.id]);
  await db.runAsync("INSERT INTO topic_stats (user_id, topic_id, attempts, correct, mastery) VALUES ('u1', ?, 5, 1, 0.1) ON CONFLICT DO NOTHING", [q.topic_id]);
  let res = await R.classifyUserErrors(db, 'u1', 'fr');
  assert.equal(res.items.length, 1); assert.equal(res.items[0].category, 'gap'); assert.equal(res.summary.gap, 1);
  await R.setOverride(db, 'u1', 'aa1', 'time');
  res = await R.classifyUserErrors(db, 'u1', 'fr');
  assert.equal(res.items[0].category, 'time'); assert.equal(res.items[0].overridden, true);
  await R.setOverride(db, 'u1', 'aa1', null);
  assert.equal((await R.classifyUserErrors(db, 'u1', 'fr')).items[0].category, 'gap');
});
await step('préparation physique : validation et résumé, rien d’inventé', async () => {
  assert.equal((await R.addPhys(db, 'u1', { testLabel: 'x', value: 1, unit: 's', better: 'lower', doneOn: '2026-01-01' })).reason, 'test');
  assert.equal((await R.addPhys(db, 'u1', { testLabel: 'Course', value: -1, unit: 's', better: 'lower', doneOn: '2026-01-01' })).reason, 'value');
  assert.equal((await R.addPhys(db, 'u1', { testLabel: 'Course', value: 1, unit: '', better: 'lower', doneOn: '2026-01-01' })).reason, 'unit');
  assert.equal((await R.addPhys(db, 'u1', { testLabel: 'Course', value: 1, unit: 's', better: 'lower', doneOn: 'hier' })).reason, 'date');
  assert.equal((await R.listPhys(db, 'u1')).length, 0, 'aucune donnée préremplie');
  for (const [v, d] of [[50, '2026-01-01'], [46, '2026-02-01'], [48, '2026-03-01']]) assert.ok((await R.addPhys(db, 'u1', { testLabel: 'Course', value: v, unit: 's', better: 'lower', doneOn: d })).ok);
  const [s] = L.summarizePhys(await R.listPhys(db, 'u1'));
  assert.deepEqual({ c: s.count, f: s.first, l: s.last, b: s.best, d: s.delta, i: s.improved }, { c: 3, f: 50, l: 48, b: 46, d: -2, i: true });
  const one = L.summarizePhys([{ testLabel: 'A', value: 3, unit: 'm', better: 'higher', doneOn: '2026-01-01' }])[0];
  assert.equal(one.improved, null);
});
await step('hub, i18n et couverture', () => {
  const mine = HUB_ENTRIES.filter((e) => e.id.startsWith('l.'));
  assert.equal(mine.length, 6);
  for (const lang of ['fr', 'en', 'ar', 'pt']) { const m = getMessages(lang); for (const e of mine) assert.ok(e.title(m) && e.subtitle(m)); assert.ok(m.hubGroups.l); }
  const rules = JSON.parse(readFileSync('docs/coverage/l.json', 'utf8')).rules;
  const tree = readFileSync('docs/arborescence.md', 'utf8').split('\n');
  for (const r of rules) assert.ok(tree.some((l) => l.includes(r.match)), r.match);
});
console.log(`wp_l : ${n} étapes ok`);
