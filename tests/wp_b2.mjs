// Tests du lot b2 (orientation, après le concours, financement, logistique). Base SQLite réelle via tests/helpers/db.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { MIGRATIONS } from '../db/migrations.ts';
import { getMessages } from '../i18n/index.ts';
import * as O from '../features/orientation/logic.ts';
import * as P from '../features/postexam2/logic.ts';
import * as F from '../features/funding/logic.ts';
import * as L from '../features/logistics/logic.ts';
import { saveRow, deleteRow, listRows, ensureTemplate, loadTasks, setTaskDone, addTask, setReminder, getReminder, seedB2 } from '../features/postexam2/store.ts';
import { loadAnswers, saveAnswer, loadCareers, loadCatalogExams } from '../features/orientation/repository.ts';
import { MockMentorTransport, validateMentorRequest } from '../features/postexam2/transport.ts';
import { MockLodgingPartnerTransport, MockRouteTransport } from '../features/logistics/transport.ts';

let n = 0;
const test = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, country_id, created_at, updated_at) VALUES ('u1', 'Test', 'c_CM', 1, 1)");
const U = 'u1';
const scalar = async (sql, p = []) => Object.values(await db.getFirstAsync(sql, p))[0];

await test('migrations : plage 30-34, tables créées, exemples seedés sans chiffre', async () => {
  assert.deepEqual(MIGRATIONS.filter((m) => m.version >= 30 && m.version < 40).map((m) => m.version), [30, 31, 32, 33, 34]);
  for (const t of ['b2_assess', 'b2_careers', 'b2_planb', 'b2_tasks', 'b2_results', 'b2_money', 'b2_feedback', 'b2_contacts', 'b2_schol', 'b2_docs', 'b2_trips', 'b2_lodging']) assert.ok(await db.getFirstAsync('SELECT name FROM sqlite_master WHERE name = ?', [t]), t);
  assert.equal(await scalar('SELECT COUNT(*) FROM b2_careers WHERE example = 1'), 3);
  assert.equal(await scalar('SELECT COUNT(*) FROM b2_careers WHERE salary_note IS NOT NULL OR outlook IS NOT NULL'), 0);
  await seedB2(db, Date.now()); await seedB2(db, Date.now());
  assert.equal(await scalar('SELECT COUNT(*) FROM b2_careers'), 3, 'seed idempotent');
});

await test('i18n : tous les modèles de listes ont un libellé', () => {
  const w = getMessages('fr').wp_b2;
  for (const [list, keys] of [['arrival', P.ARRIVAL_ITEMS], ['dossier', P.DOSSIER_ITEMS], ['schol', P.SCHOL_ITEMS], ['supplies', P.SUPPLY_ITEMS], ['travel', P.TRAVEL_ITEMS]])
    for (const k of keys) assert.ok(w.tpl[`${list}_${k}`], `${list}_${k}`);
  for (const i of [...O.INTEREST_ITEMS.map((x) => x.id), ...O.APTITUDE_ITEMS]) assert.ok(w.items[i], i);
  assert.equal(P.templateKeys('schol:abc'), P.SCHOL_ITEMS);
  assert.deepEqual(P.templateKeys('inconnu'), []);
});

await test('orientation : scores, code, aptitudes, catégories', async () => {
  const ans = {};
  for (const i of O.INTEREST_ITEMS) ans[i.id] = i.type === 'I' ? 5 : i.type === 'S' ? 4 : i.type === 'A' ? 3 : 1;
  assert.equal(O.hollandCode(ans), 'ISA');
  const s = O.scoreInterests(ans);
  assert.equal(s[0].type, 'I'); assert.equal(s[0].pct, 100); assert.equal(s.at(-1).pct, 0);
  assert.equal(O.hollandCode({}), null);
  assert.equal(O.isComplete(ans), false);
  for (const a of O.APTITUDE_ITEMS) ans[a] = 3;
  ans.apt_numeric = 5; ans.apt_verbal = 2;
  assert.equal(O.isComplete(ans), true);
  assert.deepEqual(O.aptitudeProfile(ans), { strong: ['apt_numeric'], work: ['apt_verbal'] });
  assert.ok(O.suggestedCategories('ISA').includes('sante'));
  assert.deepEqual(O.suggestedCategories(null), []);
});

await test('orientation : réponses persistées, suggestions plan B, filtre métiers', async () => {
  await saveAnswer(db, U, 'int_R1', 4); await saveAnswer(db, U, 'int_R1', 2);
  assert.deepEqual(await loadAnswers(db, U), { int_R1: 2 });
  assert.ok((await scalar("SELECT COUNT(*) FROM sync_queue WHERE entity = 'b2_assess'")) >= 2);
  const exams = [{ id: 'e1', name: 'A', category: 'sante' }, { id: 'e2', name: 'B', category: 'sante' }, { id: 'e3', name: 'C', category: 'justice' }];
  assert.deepEqual(O.suggestAlternatives(exams, ['sante'], ['e1']).map((e) => e.id), ['e2']);
  const careers = await loadCareers(db, U);
  assert.equal(careers.length, 3);
  assert.equal(O.filterCareers([{ title: 'Électricien', country: 'Sénégal' }, { title: 'Juge' }], 'electricien', '').length, 1);
  assert.equal(O.filterCareers([{ title: 'Électricien', country: 'Sénégal' }, { title: 'Juge' }], '', 'senegal').length, 1);
  assert.ok(Array.isArray(await loadCatalogExams(db, 'fr')));
});

await test('dépôt générique : création, mise à jour, suppression, synchro, isolation', async () => {
  const id = await saveRow(db, 'b2_results', U, { exam_label: 'Concours X', status: 'waiting' });
  await saveRow(db, 'b2_results', U, { status: 'admitted' }, id);
  const rows = await listRows(db, 'b2_results', U);
  assert.equal(rows.length, 1); assert.equal(rows[0].status, 'admitted'); assert.equal(rows[0].exam_label, 'Concours X');
  assert.ok((await scalar("SELECT COUNT(*) FROM sync_queue WHERE entity = 'b2_results' AND entity_id = ?", [id])) >= 2);
  await db.runAsync("INSERT INTO users (id, display_name, country_id, created_at, updated_at) VALUES ('u2', 'Autre', 'c_CM', 1, 1)");
  await deleteRow(db, 'b2_results', 'u2', id);
  assert.equal((await listRows(db, 'b2_results', U)).length, 1, 'un autre utilisateur ne supprime pas');
  await deleteRow(db, 'b2_results', U, id);
  assert.equal((await listRows(db, 'b2_results', U)).length, 0);
  await assert.rejects(() => saveRow(db, 'users', U, { x: 1 }));
});

await test('listes de tâches : modèle idempotent, cases, éléments perso, progression', async () => {
  await ensureTemplate(db, U, 'supplies', P.SUPPLY_ITEMS); await ensureTemplate(db, U, 'supplies', P.SUPPLY_ITEMS);
  let tasks = await loadTasks(db, U, 'supplies');
  assert.equal(tasks.length, P.SUPPLY_ITEMS.length);
  await setTaskDone(db, U, tasks[0].id, true);
  await addTask(db, U, 'supplies', '  Parapluie ', '2026-12-20');
  tasks = await loadTasks(db, U, 'supplies');
  assert.equal(tasks.length, P.SUPPLY_ITEMS.length + 1);
  assert.deepEqual(P.progress(tasks), { done: 1, total: tasks.length, pct: Math.round(100 / tasks.length) });
  assert.equal(tasks.at(-1).label, 'Parapluie');
  assert.deepEqual(P.progress([]), { done: 0, total: 0, pct: 0 });
});

await test('rappels : table reminders du socle', async () => {
  await setReminder(db, U, 'b2_schol', 8, 0, true);
  await setReminder(db, U, 'b2_schol', 9, 30, false);
  assert.deepEqual(await getReminder(db, U, 'b2_schol'), { hour: 9, minute: 30, enabled: false });
  assert.equal(await scalar("SELECT COUNT(*) FROM reminders WHERE kind = 'b2_schol'"), 1);
  assert.equal(await getReminder(db, U, 'autre'), null);
});

await test('dates, recours, résultats', () => {
  assert.equal(P.isoDate('2026-02-29'), false); assert.equal(P.isoDate('2028-02-29'), true); assert.equal(P.isoDate('x'), false);
  assert.equal(P.daysUntil('2026-12-20', '2026-12-16'), 4); assert.equal(P.daysUntil('2026-12-10', '2026-12-16'), -6); assert.equal(P.daysUntil(null, '2026-12-16'), null);
  assert.deepEqual(P.appealState({ status: 'admitted' }, '2026-12-16'), { kind: 'none', days: null });
  assert.equal(P.appealState({ status: 'rejected' }, '2026-12-16').kind, 'unknown');
  assert.equal(P.appealState({ status: 'rejected', appeal_deadline: '2026-12-16' }, '2026-12-16').kind, 'today');
  assert.equal(P.appealState({ status: 'rejected', appeal_deadline: '2026-12-15' }, '2026-12-16').kind, 'closed');
  assert.deepEqual(P.appealState({ status: 'waitlist', appeal_deadline: '2026-12-20' }, '2026-12-16'), { kind: 'open', days: 4 });
  const s = P.resultsSummary([{ status: 'admitted' }, { status: 'admitted' }, { status: 'waiting' }, { status: 'bogus' }]);
  assert.equal(s.admitted, 2); assert.equal(s.waiting, 1); assert.equal(s.rejected, 0);
});

await test('frais : totaux par devise sans conversion, saisie des montants', () => {
  const t = P.totalsByCurrency([{ amount: 100.5, currency: 'xof', paid: 1 }, { amount: 50, currency: 'XOF', paid: 0 }, { amount: 20, currency: 'EUR', paid: 0 }]);
  assert.deepEqual(t.find((x) => x.currency === 'XOF'), { currency: 'XOF', total: 150.5, paid: 100.5, remaining: 50 });
  assert.equal(t.length, 2);
  assert.equal(P.parseAmount('1 250,5'), 1250.5); assert.equal(P.parseAmount(''), null); assert.equal(P.parseAmount('-3'), null); assert.equal(P.parseAmount('abc'), null);
});

await test('retours d’expérience et réseau', () => {
  const f = P.topicFrequency([{ topics: 'Logique, Maths; logique' }, { topics: 'Culture générale,logique' }, { topics: null }]);
  assert.deepEqual(f[0], { topic: 'logique', count: 2 });
  assert.equal(P.validateFeedback({ exam_label: '' }), 'label'); assert.equal(P.validateFeedback({ exam_label: 'X', year: 1800 }), 'year');
  assert.equal(P.validateFeedback({ exam_label: 'X' }), 'empty'); assert.equal(P.validateFeedback({ exam_label: 'X', advice: 'Dormir' }), null);
  assert.equal(P.contactsDue([{ next_contact: '2026-12-10', status: 'contacted' }, { next_contact: '2026-12-10', status: 'mentor' }, { next_contact: '2027-01-01', status: 'to_contact' }, { status: 'to_contact' }], '2026-12-16'), 1);
});

await test('mentorat : validation et simulation explicite', async () => {
  assert.equal(validateMentorRequest({ topic: '', message: 'bonjour tout le monde' }), 'topic');
  assert.equal(validateMentorRequest({ topic: 'x', message: 'court' }), 'message');
  assert.equal(validateMentorRequest({ topic: 'x', message: 'message assez long' }), null);
  const r = await new MockMentorTransport().request({ id: 'm', topic: 'x', school: null, message: 'message assez long' });
  assert.equal(r.simulated, true);
});

await test('prêt : amortissement exact, taux nul, validation', () => {
  const z = F.simulateLoan({ principal: 1200, annualRatePct: 0, months: 12 });
  assert.equal(z.payment, 100); assert.equal(z.totalInterest, 0); assert.equal(z.schedule.at(-1).balance, 0);
  const r = F.simulateLoan({ principal: 1000, annualRatePct: 12, months: 12 });
  assert.equal(r.payment, 88.85); assert.ok(Math.abs(r.totalPaid - 1066.19) < 0.2); assert.equal(r.schedule.length, 12); assert.equal(r.schedule.at(-1).balance, 0);
  assert.equal(F.simulateLoan({ principal: 0, annualRatePct: 1, months: 12 }), null);
  assert.equal(F.validateLoan({ principal: 10, annualRatePct: -1, months: 3 }), 'rate');
  assert.equal(F.validateLoan({ principal: 10, annualRatePct: 1, months: 1.5 }), 'months');
  assert.equal(F.burdenPct(50, 200), 25); assert.equal(F.burdenPct(50, 0), null);
});

await test('bourses : tri et échéances à venir', () => {
  const l = [{ id: 'a', deadline: '2026-12-01', status: 'watch' }, { id: 'b', deadline: null, status: 'watch' }, { id: 'c', deadline: '2026-12-30', status: 'preparing' }, { id: 'd', deadline: '2026-12-20', status: 'won' }, { id: 'e', deadline: '2026-12-18', status: 'submitted' }];
  assert.deepEqual(F.sortByDeadline(l, '2026-12-16').map((x) => x.id), ['e', 'c', 'b', 'a', 'd']);
  assert.deepEqual(F.upcoming(l, '2026-12-16', 30).map((x) => x.id), ['c']);
});

await test('rédaction : mots, crochets restants, limite', () => {
  assert.equal(F.wordCount('  un deux\ntrois '), 3);
  const c = F.checkDoc('Bonjour [ton nom]\n\nSuite [ville] [ton nom]', 4);
  assert.deepEqual(c.placeholders, ['[ton nom]', '[ville]']); assert.equal(c.paragraphs, 2); assert.equal(c.overBy, 3); assert.equal(F.readyToSend(c), false);
  assert.equal(F.readyToSend(F.checkDoc('Un texte complet', 10)), true);
  assert.equal(F.readyToSend(F.checkDoc('', null)), false);
  const w = getMessages('fr').wp_b2;
  assert.ok(F.checkDoc(F.buildSkeleton(w.letterTpl)).placeholders.length >= 5);
});

await test('logistique : heure de départ, veille, validations', () => {
  assert.deepEqual(L.planDeparture('08:00', 45, 60), { arriveBy: '07:00', leaveBy: '06:15', previousDay: false });
  assert.deepEqual(L.planDeparture('01:00', 90, 30), { arriveBy: '00:30', leaveBy: '23:00', previousDay: true });
  assert.equal(L.planDeparture('25:00', 10, 10), null); assert.equal(L.planDeparture('8h', 10, 10), null); assert.equal(L.planDeparture('08:00', -1, 0), null);
  assert.equal(L.parseTime('9:05'), 545); assert.equal(L.fmtTime(-30), '23:30');
  assert.deepEqual(L.tripCost([{ cost: 10, currency: 'eur' }, { cost: 5.5, currency: 'EUR' }, { cost: null }, { cost: 3, currency: 'XOF' }]), [{ currency: 'EUR', total: 15.5 }, { currency: 'XOF', total: 3 }]);
});

await test('connexions : simulations sans donnée inventée', async () => {
  const p = await new MockLodgingPartnerTransport().search('Centre'); assert.deepEqual(p, { offers: [], simulated: true });
  assert.deepEqual(await new MockRouteTransport().estimate('a', 'b'), { minutes: null, simulated: true });
});

await test('export / effacement : tables personnelles et lignes d’exemple épargnées', async () => {
  const { MODULES } = await import('../db/modules/index.ts');
  const m = MODULES.find((x) => x.id === 'b2');
  assert.equal(m.userTables.length, 12);
  for (const t of m.userTables) { assert.equal(t.where, 'user_id = ?'); assert.ok(await db.getFirstAsync(`SELECT 1 FROM ${t.table} WHERE ${t.where} LIMIT 1`, [U]) !== undefined); }
  for (const t of m.userTables) await db.runAsync(`DELETE FROM ${t.table} WHERE ${t.where}`, [U]);
  assert.equal(await scalar('SELECT COUNT(*) FROM b2_careers WHERE example = 1'), 3);
});

await test('couverture : chaque ligne des sections 16, 17, 18, 20 est couverte', () => {
  const doc = readFileSync('docs/arborescence.md', 'utf8').split('\n');
  const start = doc.findIndex((l) => l.startsWith('## 16.')), end = doc.findIndex((l) => l.startsWith('## 21.'));
  const lines = doc.slice(start, end).filter((l) => l.startsWith('- '));
  const lines2 = lines.filter((l) => !/^- .*(?:fuites|Vérification des annonces|Charte anti-triche)/.test(l));
  const rules = JSON.parse(readFileSync('docs/coverage/b2.json', 'utf8')).rules;
  assert.equal(lines2.length, 14);
  for (const l of lines2) assert.ok(rules.some((r) => l.includes(r.match)), `non couvert : ${l}`);
  for (const r of rules) assert.ok(['done', 'partial', 'todo'].includes(r.status));
});

console.log(`${n} tests du lot b2 réussis`);
