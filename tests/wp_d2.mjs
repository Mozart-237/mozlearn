// Tests du lot d2 : écrits et oraux (logique pure, base réelle, contrat de correction, couverture).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { countWords, wordStatus, formatClock, timeLevel, shouldAutosave, scoreRubric, toGrade, parseOfficialRubric, summarizeProgress } from '../features/written/logic.ts';
import { oralPhase } from '../features/oral/logic.ts';
import { RecorderUnavailable } from '../features/oral/recorder.ts';
import { ReviewTransportMock } from '../features/written/transport.ts';
import * as R from '../features/written/repository.ts';
import { setSetting } from '../db/settings.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };

await step('comptage de mots, cible et chrono', () => {
  assert.equal(countWords("  l'idée — est  claire ! "), 3);
  assert.equal(countWords(''), 0);
  assert.equal(wordStatus(80, 100), 'under'); assert.equal(wordStatus(105, 100), 'ok'); assert.equal(wordStatus(130, 100), 'over'); assert.equal(wordStatus(5, null), 'none');
  assert.equal(formatClock(3725), '1:02:05'); assert.equal(formatClock(65), '01:05');
  assert.equal(timeLevel(10, null), 'free'); assert.equal(timeLevel(3500, 3600), 'warn'); assert.equal(timeLevel(3600, 3600), 'over');
  assert.equal(shouldAutosave({ plan: '', body: 'a' }, { plan: '', body: 'a' }, 0, 9999), false);
  assert.equal(shouldAutosave({ plan: '', body: 'a' }, { plan: '', body: 'ab' }, 1000, 1500), false);
  assert.equal(shouldAutosave({ plan: '', body: 'a' }, { plan: '', body: 'ab' }, 1000, 2600), true);
});

await step('grille : pourcentage, barème saisi, validation stricte', () => {
  const crit = [{ id: 'a', weight: 1 }, { id: 'b', weight: 3 }];
  assert.equal(scoreRubric(crit, { a: 4 }), null);
  assert.equal(scoreRubric(crit, { a: 4, b: 2 }), 62.5);
  assert.equal(toGrade(62.5, null), null); assert.equal(toGrade(50, 20), 10);
  assert.throws(() => parseOfficialRubric({ maxScore: 0, criteria: [] }));
  assert.throws(() => parseOfficialRubric({ maxScore: 20, criteria: [{ label: '', weight: 1 }] }));
  assert.deepEqual(parseOfficialRubric({ maxScore: 20, criteria: [{ label: ' Fond ', weight: 2 }] }).criteria, [{ id: 'c1', label: 'Fond', weight: 2 }]);
});

await step('progression : moyenne et tendance honnêtes', () => {
  const mk = (p, i) => ({ kind: 'dissertation', percent: p, at: i });
  assert.equal(summarizeProgress([mk(50, 1), mk(60, 2), mk(70, 3)])[0].trend, null);
  assert.equal(summarizeProgress([mk(40, 1), mk(40, 2), mk(60, 3), mk(70, 4), mk(80, 5)])[0].trend, 'up');
  assert.equal(summarizeProgress([{ kind: 'x', percent: null, at: 1 }])[0].average, null);
});

await step('minuteur oral et enregistreur indisponible', async () => {
  assert.deepEqual(oralPhase(60, 120, 10), { phase: 'prep', remaining: 50 });
  assert.deepEqual(oralPhase(60, 120, 100), { phase: 'speak', remaining: 80 });
  assert.equal(oralPhase(0, 120, 120).phase, 'over');
  const r = new RecorderUnavailable();
  assert.equal(r.available, false);
  await assert.rejects(() => r.start());
  assert.equal(await r.stop(), null);
});

const db = await createTestDb();
const user = await db.getFirstAsync('SELECT id FROM users LIMIT 1');
if (user) await setSetting(db, 'current_user_id', user.id);
else {
  await db.runAsync("INSERT INTO users (id, email, display_name, created_at, updated_at) VALUES ('u1','a@b.c','T',0,0)").catch(() => {});
  await setSetting(db, 'current_user_id', 'u1');
}

await step('seeds : sujets d\'exemple et grilles non relues, idempotents', async () => {
  await R.seedD2(db, 1); await R.seedD2(db, 2);
  const p = await R.listPrompts(db, 'fr', 'written');
  assert.ok(p.length >= 5 && p.every((x) => x.isExample));
  const o = await R.listPrompts(db, 'en', 'oral');
  assert.ok(o.some((x) => x.kind === 'situation') && o.some((x) => x.kind === 'interview'));
  const g = await db.getAllAsync('SELECT * FROM d2_rubrics WHERE source = ?', ['generic']);
  assert.ok(g.length >= 8 && g.every((x) => x.reviewed === 0 && x.verified === 0 && x.max_score === null));
  const rows = await db.getAllAsync('SELECT COUNT(*) c FROM d2_prompts');
  assert.equal(rows[0].c, p.length + o.length);
});

await step('copie : brouillon, autosave, soumission, auto-évaluation, sync', async () => {
  const id = await R.startEssay(db, { promptId: 'ex_diss_1', kind: 'dissertation', timeLimitSec: 7200 });
  await R.saveDraft(db, id, { plan: 'I. II.', body: 'Un deux trois quatre', elapsedSec: 42 });
  let e = await R.getEssay(db, 'fr', id);
  assert.equal(e.wordCount, 4); assert.equal(e.elapsedSec, 42); assert.equal(e.status, 'draft'); assert.ok(e.title.length > 0);
  await assert.rejects(() => R.requestReview(db, new ReviewTransportMock(), e, 'tutor'));
  const empty = await R.startEssay(db, { customTitle: 'x', kind: 'culture' });
  await assert.rejects(() => R.submitEssay(db, empty));
  await R.submitEssay(db, id);
  await R.saveDraft(db, id, { plan: '', body: 'modifié après remise', elapsedSec: 1 });
  e = await R.getEssay(db, 'fr', id);
  assert.equal(e.body, 'Un deux trois quatre'); assert.equal(e.status, 'submitted');
  const [rub] = await R.listRubrics(db, 'dissertation');
  await assert.rejects(() => R.selfGradeEssay(db, id, rub, { ideas: 4 }));
  const full = Object.fromEntries(rub.criteria.map((c) => [c.id, 3]));
  assert.equal(await R.selfGradeEssay(db, id, rub, full), 75);
  e = await R.getEssay(db, 'fr', id);
  assert.equal(e.status, 'self_graded'); assert.equal(e.selfPercent, 75);
  const q = await db.getAllAsync("SELECT * FROM sync_queue WHERE entity = 'd2_essays'");
  assert.ok(q.length >= 3);
});

await step('correction tuteur : simulation, aucun retour inventé', async () => {
  const [e] = await R.listEssays(db, 'fr');
  const t = new ReviewTransportMock();
  assert.equal(t.blocked, true); assert.equal(t.simulated, true);
  const res = await R.requestReview(db, t, { ...e, status: 'submitted' }, 'peer');
  assert.equal(res.status, 'simulated');
  assert.equal(await t.fetch('x'), null);
  assert.equal((await R.listReviewRequests(db, e.id))[0].status, 'simulated');
});

await step('barème saisi + note, séance orale, progression', async () => {
  const parsed = parseOfficialRubric({ maxScore: 20, criteria: [{ label: 'Fond', weight: 2 }, { label: 'Forme', weight: 1 }] });
  await R.saveUserRubric(db, 'dissertation', 'Mon concours', parsed.criteria, parsed.maxScore);
  const rs = await R.listRubrics(db, 'dissertation');
  const mine = rs.find((r) => r.source === 'user');
  assert.ok(mine && mine.verified === false && mine.maxScore === 20);
  const [or] = await R.listRubrics(db, 'interview');
  const pct = await R.saveOralSession(db, { promptId: 'ex_int_1', kind: 'interview', prepSec: 0, speakSec: 180, elapsedSec: 150, rubric: or, scores: Object.fromEntries(or.criteria.map((c) => [c.id, 2])), notes: 'n' });
  assert.equal(pct, 50);
  const oral = await R.listOralSessions(db, 'fr');
  assert.equal(oral.length, 1);
  const prog = await R.loadProgress(db, 'fr');
  assert.equal(prog.oral[0].average, 50); assert.equal(prog.written[0].average, 75);
  assert.equal((await db.getFirstAsync('SELECT recording FROM d2_oral_sessions')).recording, 'unavailable');
});

await step('couverture : chaque règle correspond à une ligne unique de l\'arborescence', () => {
  const rules = JSON.parse(readFileSync('docs/coverage/d2.json', 'utf8')).rules;
  const tree = readFileSync('docs/arborescence.md', 'utf8');
  assert.ok(rules.length >= 8);
  for (const r of rules) assert.equal(tree.split('\n').filter((l) => l.includes(r.match)).length, 1, r.match);
});

console.log(`wp_d2 : ${n} étapes ok`);
