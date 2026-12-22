// Tests du lot c2 (parcours adaptatif, gamification, méthodologie). Base SQLite réelle via tests/helpers/db.mjs.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { MIGRATIONS } from '../db/migrations.ts';
import { getMessages } from '../i18n/index.ts';
import * as A from '../features/adaptive/logic.ts';
import * as G from '../features/gamify/logic.ts';
import * as M from '../features/method/logic.ts';
import * as AR from '../features/adaptive/repository.ts';
import * as GR from '../features/gamify/repository.ts';
import * as MR from '../features/method/repository.ts';
import { MockGamifyTransport } from '../features/gamify/transport.ts';

let n = 0;
const test = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, country_id, created_at, updated_at) VALUES ('u1', 'Test', 'c_CM', 1, 1)");
const U = 'u1';
const scalar = async (sql, p = []) => Object.values(await db.getFirstAsync(sql, p))[0];

await test('migrations : plage 50-51, tables créées, badges seedés en 4 langues sans doublon', async () => {
  assert.deepEqual(MIGRATIONS.filter((m) => m.version >= 50 && m.version < 60).map((m) => m.version), [50, 51]);
  for (const t of ['c2_memos', 'c2_special_tasks', 'c2_method_done', 'c2_challenges']) assert.ok(await db.getFirstAsync('SELECT name FROM sqlite_master WHERE name = ?', [t]), t);
  assert.equal(await scalar("SELECT COUNT(*) FROM badges WHERE code LIKE 'c2_%'"), G.BADGES.length);
  const row = await db.getFirstAsync("SELECT name_i18n FROM badges WHERE code = 'c2_streak_7'");
  assert.deepEqual(Object.keys(JSON.parse(row.name_i18n)).sort(), ['ar', 'en', 'fr', 'pt']);
  const { module_c2 } = await import('../db/modules/wp_c2.ts');
  await module_c2.seeds[0].run(db, 1); await module_c2.seeds[0].run(db, 2);
  assert.equal(await scalar("SELECT COUNT(*) FROM badges WHERE code LIKE 'c2_%'"), G.BADGES.length, 'seed idempotent');
  assert.equal(module_c2.userTables.length, 4);
});

await test('i18n : chaque modèle, badge, défi et fiche a un texte', () => {
  const w = getMessages('fr').wp_c2;
  for (const [k, list] of Object.entries(A.SPECIAL_TEMPLATES)) for (const [key] of list) assert.ok(w.tpl[`${k}_${key}`], `${k}_${key}`);
  for (const k of A.SPECIAL_KINDS) assert.ok(w.plans[k] && w.plansDesc[k], k);
  for (const b of G.BADGES) assert.ok(w.badges[b.code] && w.badgesDesc[b.code], b.code);
  for (const c of G.CHALLENGES) assert.ok(w.challenges[c.tpl], c.tpl);
  for (const m of M.METHOD_ITEMS) assert.ok(w.methods[m.id] && w.methodsBody[m.id], m.id);
  for (const c of M.METHOD_CATS) assert.ok(w.cats[c], c);
  assert.equal(w.weekdays.length, 7);
});

await test('dates et semaine', () => {
  assert.equal(A.mondayOf('2027-03-10'), '2027-03-08');
  assert.equal(A.mondayOf('2027-03-14'), '2027-03-08');
  assert.equal(A.diffDays('2027-03-01', '2027-03-31'), 30);
  assert.ok(A.isDay('2027-02-28') && !A.isDay('2027-02-30') && !A.isDay('x'));
  assert.equal(A.weekDays('2027-03-08').length, 7);
  assert.equal(A.fmt('{a}/{b} {c}', { a: 1, b: 'x' }), '1/x {c}');
});

await test('points faibles : seuil minimal de réponses, tri par maîtrise', () => {
  const s = (id, attempts, mastery, next = null) => ({ topicId: id, name: id, attempts, correct: 0, mastery, nextReviewAt: next });
  const weak = A.rankWeak([s('a', 2, 0.1), s('b', 5, 0.6), s('c', 4, 0.2)]);
  assert.deepEqual(weak.map((x) => x.topicId), ['c', 'b']);
  assert.deepEqual(A.rankWeak([s('a', 1, 0)]), []);
  assert.deepEqual(A.dueTopics([s('a', 3, 0.5, 100), s('b', 3, 0.5, 50), s('c', 3, 0.5, 999), s('d', 3, 0.5, null)], 200).map((x) => x.topicId), ['b', 'a']);
});

await test('replanification : capacité, repos, limite d’épreuve', () => {
  const it = (id, d, min, status = 'todo', kind = 'lesson') => ({ id, planned_date: d, kind, duration_min: min, status });
  const items = [it('m1', '2027-03-01', 30), it('m2', '2027-03-02', 30), it('done', '2027-03-01', 30, 'done'), it('f1', '2027-03-05', 40)];
  assert.deepEqual(A.missedItems(items, '2027-03-05').map((i) => i.id), ['m1', 'm2']);
  const r = A.replan(items, '2027-03-05', '2027-03-10', 60);
  assert.equal(r.unplaced.length, 0);
  const load = {};
  for (const i of items) if (i.status === 'todo') load[i.planned_date] = (load[i.planned_date] ?? 0) + i.duration_min;
  for (const m of r.moves) { load[m.to] = (load[m.to] ?? 0) + 30; assert.ok(m.to >= '2027-03-05' && m.to < '2027-03-10'); }
  // 2027-03-05 contient déjà 40 min (+ m1/m2 ne tiennent pas dedans car 40+30 > 60) → ailleurs
  assert.notEqual(r.moves[0].to, '2027-03-05');
  const none = A.replan(items, '2027-03-05', '2027-03-05', 60);
  assert.equal(none.moves.length, 0); assert.deepEqual(none.unplaced, ['m1', 'm2']);
  const rest = A.replan([it('m', '2027-03-01', 20)], '2027-03-05', '2027-03-15', 60, [A.weekday('2027-03-05')]);
  assert.equal(rest.moves[0].to, '2027-03-06');
});

await test('groupement hebdomadaire', () => {
  const g = A.groupByDay([{ planned_date: '2027-03-08', duration_min: 20 }, { planned_date: '2027-03-08', duration_min: 15 }, { planned_date: '2027-03-10', duration_min: null }], A.weekDays('2027-03-08'));
  assert.equal(g[0].minutes, 35); assert.equal(g[1].items.length, 0); assert.equal(g[2].items.length, 1);
});

await test('parcours spéciaux : dates relatives, bornées, suggestion', () => {
  const t = A.buildSpecialTasks('j7', '2027-06-10', '2027-06-01');
  assert.equal(t[0].due_date, '2027-06-03');
  assert.ok(t.every((x) => x.due_date >= '2027-06-01' && x.due_date <= '2027-06-10'));
  const late = A.buildSpecialTasks('j90', '2027-06-10', '2027-06-01');
  assert.ok(late.every((x) => x.due_date === '2027-06-01' || x.due_date > '2027-06-01'));
  assert.equal(A.buildSpecialTasks('catchup', '2027-06-04', '2027-06-01').at(-1).due_date, '2027-06-04');
  assert.equal(A.buildSpecialTasks('flash', null, '2027-06-01')[0].due_date, '2027-06-01');
  assert.deepEqual([0, 1, 5, 20, 60, 200].map(A.suggestKind), ['j1', 'j1', 'j7', 'j30', 'j90', 'j90']);
  assert.equal(A.suggestKind(null), null); assert.equal(A.suggestKind(-2), null);
});

await test('fiche de la veille : rien d’inventé, mémos épinglés d’abord', () => {
  const empty = A.buildEveSheet({ daysLeft: null, memos: [], weak: [], formulas: [], notebookDue: 0 });
  assert.equal(empty.empty, true);
  const s = A.buildEveSheet({ daysLeft: 1, memos: [{ id: 'a', title: 'A', formula: 'x', pinned: 0 }, { id: 'b', title: 'B', formula: 'y', pinned: 1 }], weak: [], formulas: [{ topic: 't', text: '  ' }], notebookDue: 2 });
  assert.equal(s.memos[0].id, 'b'); assert.equal(s.formulas.length, 0); assert.equal(s.empty, false);
  assert.equal(A.validateMemo({ title: ' ', formula: 'x' }), 'title');
  assert.equal(A.validateMemo({ title: 'a', formula: '' }), 'formula');
  assert.equal(A.validateMemo({ title: 'a', formula: 'b' }), null);
});

await test('niveaux, série et badges', () => {
  assert.deepEqual([0, 99, 100, 299, 300].map((x) => G.levelFromXp(x).level), [1, 1, 2, 2, 3]);
  const l = G.levelFromXp(150); assert.equal(l.into, 50); assert.equal(l.needed, 200);
  const act = new Set(['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-01', '2027-03-02']);
  assert.deepEqual(G.computeStreak(act, '2027-03-10'), { current: 3, best: 3 });
  assert.equal(G.computeStreak(act, '2027-03-11').current, 3);
  assert.equal(G.computeStreak(act, '2027-03-13').current, 0);
  const base = { xp: 0, level: 1, bestStreak: 0, planDone: 0, attempts: 0, lessons: 0, mastered: 0, methodsRead: 0, challengesDone: 0, events: 0 };
  assert.deepEqual(G.newBadges(base, new Set()), []);
  assert.deepEqual(G.newBadges({ ...base, events: 1, bestStreak: 7 }, new Set(['first_step'])), ['streak_3', 'streak_7']);
});

await test('défis hebdomadaires', () => {
  assert.equal(G.challengeState('w_plan', { planDone: 5, attempts: 0, activeDays: 0, methods: 0 }).done, true);
  const s = G.challengeState('w_days', { planDone: 0, attempts: 0, activeDays: 2, methods: 0 });
  assert.equal(s.done, false); assert.equal(s.ratio, 0.5);
  assert.equal(G.challengeState('inconnu', { planDone: 0, attempts: 0, activeDays: 0, methods: 0 }).target, 0);
});

await test('méthodes : calculateur QCM et budget de temps', () => {
  assert.equal(M.qcmGuess(4, 0, 0).advice, 'guess');
  assert.equal(M.qcmGuess(4, 0, 1 / 3).advice, 'neutral'); // 1/4 - 3/4*1/3 = 0
  assert.equal(M.qcmGuess(4, 0, 1).advice, 'skip');
  assert.equal(M.qcmGuess(4, 2, 1).advice, 'neutral'); // 1/2 - 1/2 = 0
  assert.equal(M.qcmGuess(4, 3, 5).chance, 1);
  assert.equal(M.qcmGuess(1, 0, 0), null); assert.equal(M.qcmGuess(4, 4, 0), null); assert.equal(M.qcmGuess(4, 0, -1), null); assert.equal(M.qcmGuess(4, 0, NaN), null);
  const b = M.timeBudget(120, 40, 10);
  assert.equal(b.reviewMin, 12); assert.equal(Math.round(b.perQuestionSec), 162); assert.equal(b.checkpoints[3].at, 40);
  assert.equal(M.timeBudget(0, 10, 0), null); assert.equal(M.timeBudget(60, 0, 0), null); assert.equal(M.timeBudget(60, 10, 100), null);
});

await test('dépôt : mémos, parcours spéciaux, méthodes lues', async () => {
  const id = await AR.saveMemo(db, U, { title: 'Pythagore', formula: 'a²+b²=c²' });
  await AR.saveMemo(db, U, { id, title: 'Pythagore', formula: 'a² + b² = c²', note: 'triangle rectangle' });
  await AR.setMemoPinned(db, U, id, true);
  const memos = await AR.listMemos(db, U);
  assert.equal(memos.length, 1); assert.equal(memos[0].pinned, 1); assert.equal(memos[0].formula, 'a² + b² = c²');
  assert.ok(await scalar("SELECT COUNT(*) FROM sync_queue WHERE entity = 'c2_memos'") >= 3);
  assert.equal(await AR.startSpecial(db, U, 'j7', '2027-06-10', '2027-06-01'), 6);
  await AR.startSpecial(db, U, 'j7', '2027-06-10', '2027-06-01');
  assert.equal((await AR.loadSpecial(db, U)).length, 6, 'pas de doublon');
  const first = (await AR.loadSpecial(db, U))[0];
  await AR.setSpecialDone(db, U, first.id, true);
  assert.equal((await AR.loadSpecial(db, U))[0].done, 1);
  await AR.stopSpecial(db, U, 'j7');
  assert.equal((await AR.loadSpecial(db, U)).length, 0);
  await AR.deleteMemo(db, U, id);
  assert.equal((await AR.listMemos(db, U)).length, 0);
  await MR.setRead(db, U, 'spacing', true); await MR.setRead(db, U, 'spacing', true);
  assert.deepEqual([...(await MR.loadRead(db, U))], ['spacing']);
  await MR.setRead(db, U, 'spacing', false);
  assert.equal((await MR.loadRead(db, U)).size, 0);
});

await test('replanification en base : déplace les tâches manquées', async () => {
  const exam = await db.getFirstAsync('SELECT id FROM exams LIMIT 1');
  await db.runAsync("INSERT INTO user_goals (id, user_id, exam_id, target_date, daily_minutes, status, created_at, updated_at) VALUES ('g1', ?, ?, '2027-04-30', 60, 'active', 1, 1)", [U, exam.id]);
  await db.runAsync("INSERT INTO study_plans (id, user_id, goal_id, version, generated_at) VALUES ('p1', ?, 'g1', 1, 1)", [U]);
  await db.runAsync("INSERT INTO study_plan_items (id, plan_id, planned_date, kind, duration_min, status) VALUES ('i1','p1','2027-04-01','lesson',30,'todo'), ('i2','p1','2027-04-02','quiz',30,'done')");
  const goal = await AR.loadGoal(db, U);
  assert.equal(goal.target_date, '2027-04-30');
  const items = await AR.loadReplanItems(db, U, '2027-04-05');
  const r = A.replan(items, '2027-04-05', goal.target_date, goal.daily_minutes);
  assert.deepEqual(r.moves, [{ id: 'i1', to: '2027-04-05' }]);
  await AR.applyMoves(db, r.moves);
  assert.equal(await scalar("SELECT planned_date FROM study_plan_items WHERE id = 'i1'"), '2027-04-05');
  assert.equal((await AR.loadPlanItems(db, U, '2027-04-01', '2027-04-30')).length, 2);
});

await test('gamification en base : XP idempotents, série, badges, défis', async () => {
  const today = GR.localDay(Date.now());
  const now = Date.now();
  await db.runAsync("UPDATE study_plan_items SET status = 'done', done_at = ? WHERE id = 'i1'", [now]);
  const p1 = await GR.loadProfile(db, U, today);
  const p2 = await GR.loadProfile(db, U, today);
  assert.equal(p1.xp, p2.xp, 'XP non dupliqués');
  assert.equal(p1.xp, G.XP.plan.lesson + G.XP.plan.quiz);
  assert.equal(p1.current, 1);
  assert.ok(p1.fresh.includes('first_step')); assert.deepEqual(p2.fresh, []);
  assert.equal(await scalar("SELECT COUNT(*) FROM user_badges WHERE user_id = ?", [U]), p1.earned.length);
  assert.equal((await db.getFirstAsync('SELECT current FROM user_streaks WHERE user_id = ?', [U])).current, 1);
  await db.runAsync("INSERT INTO c2_method_done (id, user_id, item_id, done_at, created_at, updated_at) VALUES ('x', ?, 'a', ?, 1, 1)", [U, now]);
  let ch = await GR.loadChallenges(db, U, today);
  const c = ch.find((x) => x.tpl === 'w_plan');
  assert.equal(c.accepted, false);
  await GR.acceptChallenge(db, U, 'w_method', today);
  assert.equal(await GR.claimChallenge(db, U, 'w_method', today), false, 'cible non atteinte');
  await GR.acceptChallenge(db, U, 'w_days', today); await GR.acceptChallenge(db, U, 'w_days', today);
  assert.equal(await scalar("SELECT COUNT(*) FROM c2_challenges WHERE user_id = ?", [U]), 2);
  const before = (await GR.loadProfile(db, U, today)).xp;
  await db.runAsync("UPDATE c2_challenges SET claimed_at = ? WHERE tpl = 'w_method'", [now]);
  assert.equal((await GR.loadProfile(db, U, today)).xp, before + G.XP.challenge);
});

await test('transport classement : simulation, aucun autre joueur inventé', async () => {
  const tr = new MockGamifyTransport();
  const b = await tr.leaderboard({ label: 'Toi', xp: 42 });
  assert.equal(b.simulated, true); assert.equal(b.entries.length, 1); assert.equal(b.entries[0].self, true);
  assert.deepEqual((await tr.rewards()).rewards, []);
});

await test('couverture, hub, routes et documents du lot', () => {
  const cov = JSON.parse(readFileSync('docs/coverage/c2.json', 'utf8')).rules;
  const tree = readFileSync('docs/arborescence.md', 'utf8');
  for (const r of cov) assert.ok(tree.includes(r.match), `règle sans ligne : ${r.match}`);
  for (const f of ['app/adaptive/index.tsx', 'app/adaptive/week.tsx', 'app/adaptive/special.tsx', 'app/adaptive/memos.tsx', 'app/adaptive/eve.tsx', 'app/gamify/index.tsx', 'app/gamify/badges.tsx', 'app/gamify/ranking.tsx', 'app/method/index.tsx', 'app/method/qcm.tsx', 'app/method/time.tsx', 'docs/api/c2.md', 'docs/integration/c2.md'])
    assert.ok(existsSync(f), f);
  for (const f of ['features/adaptive/logic.ts', 'features/gamify/logic.ts', 'features/method/logic.ts'])
    assert.ok(!/from '(react|react-native|expo)/.test(readFileSync(f, 'utf8')), `${f} doit rester pur`);
});

console.log(`${n} tests du lot c2 réussis`);
