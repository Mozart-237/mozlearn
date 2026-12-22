// Tests du lot f : statistiques, objectifs, bilans, consentement et file d'analytique, transparence, couverture.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import { accuracy, compareSelf, currentStreak, dayKey, lastDays, linePath, longestStreak, trend } from '../features/analytics/stats.ts';
import { goalRatio, goalValue, validateGoal, createGoal, listGoals, addMilestone, toggleMilestone, setGoalStatus } from '../features/analytics/goals.ts';
import { generateReport, listReports, reportLines } from '../features/analytics/reports.ts';
import { loadDashboard } from '../features/analytics/repository.ts';
import { track, flush, queueStats, sanitizeProps, MockAnalyticsTransport } from '../features/analytics/events.ts';
import { setConsent, hasConsent, listConsents, currentState } from '../features/impact/consents.ts';
import { addDecision, listDecisions, buildTransparency, loadIndicators } from '../features/impact/repository.ts';
import { buildStudyExport, exportCsv } from '../features/analytics/export.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const c = getMessages('fr').wp_f;
const NOW = Date.parse('2026-03-15T10:00:00Z');
const D = 86400000;

const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u1','Test','fr',0,0)");
await setSetting(db, 'current_user_id', 'u1');
const subj = await db.getFirstAsync('SELECT id FROM subjects LIMIT 1');
const topic = await db.getFirstAsync('SELECT id, subject_id FROM topics LIMIT 1');
const qs = await db.getAllAsync('SELECT id FROM questions LIMIT 4');

await step('statistiques pures : séries, régularité, tendance, tracé', () => {
  assert.equal(lastDays(NOW, 3).join(), '2026-03-13,2026-03-14,2026-03-15');
  assert.equal(accuracy(3, 4), 75); assert.equal(accuracy(0, 0), null);
  const active = new Set(['2026-03-15', '2026-03-14', '2026-03-12']);
  assert.equal(currentStreak(active, NOW), 2); assert.equal(longestStreak(active), 2);
  assert.equal(currentStreak(new Set(['2026-03-14']), NOW), 1);
  assert.equal(currentStreak(new Set(['2026-03-10']), NOW), 0);
  assert.deepEqual(compareSelf(5, null), { delta: null, dir: null }); assert.equal(compareSelf(7, 5).dir, 'up');
  assert.equal(trend([1, 2, 3, 4, 5]), 'up'); assert.equal(trend([5, 4, 3, 2]), 'down'); assert.equal(trend([3, 3, 3]), 'flat'); assert.equal(trend([1, 2]), null);
  const p = linePath([1, null, 3], 100, 50); assert.equal(p.points.length, 2); assert.ok(p.d.includes('M') && !p.d.includes('NaN'));
});

await step('objectifs : validation, valeur mesurée, non mesurable sans données, jalons', async () => {
  assert.equal(validateGoal('a', 5, ''), 'title'); assert.equal(validateGoal('Ok', 0, ''), 'target'); assert.equal(validateGoal('Ok', 5, '12/03'), 'due'); assert.equal(validateGoal('Ok', 5, '2026-04-01'), null);
  const w = { minutes: 120, answers: 5, activeDays: 3, accuracyPct: 80, answeredForAccuracy: 5 };
  assert.equal(goalValue({ metric: 'minutes_week', current: 0 }, w), 120);
  assert.equal(goalValue({ metric: 'accuracy_pct', current: 0 }, w), null);
  assert.equal(goalValue({ metric: 'custom', current: 4 }, w), 4);
  assert.equal(goalRatio(150, 100), 1); assert.equal(goalRatio(null, 100), 0);
  const id = await createGoal(db, { title: 'Réviser', metric: 'minutes_week', target: 300, dueDate: '' }, NOW);
  await addMilestone(db, id, 'Chapitre 1', '', NOW);
  let g = (await listGoals(db))[0];
  assert.equal(g.milestones.length, 1);
  await toggleMilestone(db, g.milestones[0].id, true, NOW);
  assert.ok((await listGoals(db))[0].milestones[0].doneAt);
  await setGoalStatus(db, id, 'done', NOW);
  assert.equal((await listGoals(db))[0].status, 'done');
  const q = await db.getFirstAsync("SELECT COUNT(*) n FROM sync_queue WHERE entity = 'f_goals'"); assert.equal(q.n, 1);
});

await step('tableau de bord et bilan : chiffres issus des seules données de la personne', async () => {
  const empty = await loadDashboard(db, 'fr', 7, NOW);
  assert.equal(empty.cur.answered, 0); assert.equal(empty.subjects.length, 0); assert.equal(empty.mocks.length, 0);
  const r0 = await generateReport(db, 'week', NOW);
  assert.ok(reportLines(c, r0).includes(c.rLineNone));
  const t0 = NOW - D;
  await db.runAsync("INSERT INTO attempts (id, user_id, kind, started_at, finished_at, duration_sec, status, updated_at) VALUES ('a1','u1','practice',?,?,600,'submitted',?)", [t0, t0 + 600000, t0]);
  for (let i = 0; i < qs.length; i += 1) await db.runAsync('INSERT INTO attempt_answers (id, attempt_id, question_id, is_correct, answered_at) VALUES (?,?,?,?,?)', [`aa${i}`, 'a1', qs[i].id, i < 3 ? 1 : 0, t0 + i * 1000]);
  await db.runAsync('INSERT INTO topic_stats (user_id, topic_id, attempts, correct, mastery) VALUES (?,?,?,?,?)', ['u1', topic.id, 4, 3, 0.75]);
  const d = await loadDashboard(db, 'fr', 7, NOW);
  assert.equal(d.cur.answered, 4); assert.equal(d.cur.correct, 3); assert.equal(Math.round(d.cur.studySec / 60), 10);
  assert.equal(d.cur.activeDays.length, 1); assert.equal(d.subjects.length, 1); assert.equal(d.subjects[0].topics[0].mastery, 0.75);
  assert.equal(d.daily.minutes.reduce((a, b) => a + b, 0), 10);
  const r = await generateReport(db, 'week', NOW);
  const lines = reportLines(c, r).join('\n');
  assert.ok(lines.includes('4, dont 3 correctes (75 %)') && lines.includes('10 min'));
  assert.equal((await listReports(db)).length, 2);
  assert.ok(Object.keys(getMessages('en').wp_f).length === Object.keys(c).length);
});

await step('consentement : rien enregistré sans accord, nettoyage des propriétés, anonymat', async () => {
  assert.equal(await hasConsent(db, 'usage_analytics'), false);
  assert.equal(await track(db, 'screen_view', { screen: 'dashboard' }, NOW), false);
  assert.equal((await queueStats(db)).pending, 0);
  const mock = new MockAnalyticsTransport();
  assert.equal((await flush(db, mock, 'fr', NOW)).status, 'no_consent'); assert.equal(mock.received.length, 0);
  await setConsent(db, 'usage_analytics', true, NOW);
  assert.equal(await track(db, 'screen_view', { screen: 'dashboard', email: 'a@b.c', note: 'Texte libre avec espaces', n: 3, ok: true }, NOW + 5), true);
  assert.equal(await track(db, 'inconnu', {}, NOW), false);
  assert.deepEqual(sanitizeProps({ screen: 'x', 'Bad Key': 1, text: 'a b', n: NaN }), { screen: 'x' });
  const rows = await db.getAllAsync('SELECT props FROM f_events'); const props = JSON.parse(rows[0].props);
  assert.deepEqual(props, { screen: 'dashboard', n: 3, ok: true });
  const r = await flush(db, mock, 'fr', NOW + 3700000);
  assert.deepEqual([r.status, r.sent, r.transport], ['ok', 1, 'mock']);
  const sent = JSON.stringify(mock.received[0]);
  assert.ok(!sent.includes('u1') && !sent.includes('userId') && mock.received[0].anonId.startsWith('anon'));
  assert.equal(mock.received[0].events[0].hour % 3600000, 0);
  assert.equal((await queueStats(db)).sent, 1);
  assert.equal((await flush(db, mock, 'fr', NOW)).status, 'empty');
  await track(db, 'feature_used', {}, NOW);
  await setConsent(db, 'usage_analytics', false, NOW + 10);
  assert.equal((await queueStats(db)).pending, 0);
  assert.equal(currentState(await listConsents(db), 'usage_analytics'), 'withdrawn');
  assert.equal(currentState(await listConsents(db), 'aggregated_impact'), 'never');
  assert.equal((await listConsents(db)).length, 2);
});

await step('gouvernance : journal de décisions, indicateurs honnêtes, transparence, export', async () => {
  assert.equal(await addDecision(db, { category: 'data', title: 'a', rationale: '' }, NOW), false);
  assert.equal(await addDecision(db, { category: 'algorithm', title: 'Seuil de maîtrise', rationale: 'Pour éviter les faux positifs' }, NOW), true);
  assert.equal((await listDecisions(db)).length, 1);
  const ind = await loadIndicators(db); assert.equal(ind.answers, 4); assert.equal(ind.goalsDone, 1);
  const tp = (await buildTransparency(db, c, NOW)).join('\n');
  assert.ok(tp.includes('2026-03-15') && tp.includes('Séries d’exercices : 1') && tp.includes('Retiré') && tp.includes('Jamais demandé') && tp.includes('1, dont 1 en simulation'));
  const ex = await buildStudyExport(db, 'fr', NOW);
  assert.equal(ex.daily.length, 90); assert.equal(ex.goals.length, 1); assert.ok(exportCsv(ex).startsWith('day,minutes,answered,accuracy_pct'));
  const ids = ex.daily.filter((r) => r.answered > 0); assert.equal(ids.length, 1); assert.equal(ids[0].day, dayKey(NOW - D));
});

await step('i18n : indicateurs globaux « Non communiqué » dans les 4 langues', () => {
  for (const l of ['fr', 'en', 'ar', 'pt']) assert.ok(getMessages(l).wp_f.nc.length > 3);
  assert.equal(c.nc, 'Non communiqué');
});

await step('couverture : chaque règle désigne exactement une ligne de l\'arborescence', () => {
  const tree = readFileSync('docs/arborescence.md', 'utf8');
  const rules = JSON.parse(readFileSync('docs/coverage/f.json', 'utf8')).rules;
  assert.ok(rules.length >= 10);
  for (const r of rules) assert.equal(tree.split('\n').filter((x) => x.includes(r.match)).length, 1, r.match);
});

console.log(`wp_f : ${n} étapes ok`);
