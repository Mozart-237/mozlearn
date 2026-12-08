// Test d'intégration : vraie base SQLite en mémoire + vraies migrations, données de départ et requêtes.
// Lancer : node --experimental-strip-types --import ./tests/register.mjs tests/db.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../db/migrations.ts';
import { seedIfNeeded } from '../db/seed.ts';
import { getSetting, setSetting } from '../db/settings.ts';
import { finishOnboarding } from '../features/onboarding/repository.ts';
import { loadProfile, saveProfile } from '../features/profile/repository.ts';
import { addGoal, listGoals, removeGoal, setPrimaryGoal } from '../features/profile/goals.ts';
import { listCatalogCountries, listCatalogExams, loadExamSheet, setExamAlert, loadUpcomingDeadlines } from '../features/catalog/repository.ts';
import { listTopics, loadTopic, loadLesson, setLessonCompleted, listAnnaleCountries, listAnnales, loadAnnalePaper } from '../features/content/repository.ts';
import { recordPractice, loadNotebook, loadDueQuestions, submitReview, removeFromNotebook } from '../features/notebook/repository.ts';
import { exportUserData, deleteAllUserData, saveConsent, loadConsents } from '../features/privacy/repository.ts';
import { gradeQuestion } from '../features/scoring/grading.ts';
import { toGradable, toUserAnswer } from '../features/content/questions.ts';

const raw = new DatabaseSync(':memory:');
raw.exec('PRAGMA foreign_keys = ON;');
const db = {
  async getFirstAsync(sql, p = []) { return raw.prepare(sql).get(...p) ?? null; },
  async getAllAsync(sql, p = []) { return raw.prepare(sql).all(...p); },
  async runAsync(sql, p = []) { return raw.prepare(sql).run(...p); },
  async execAsync(sql) { raw.exec(sql); },
  async withTransactionAsync(fn) {
    raw.exec('BEGIN');
    try { await fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
  },
};
const count = async (table) => (await db.getFirstAsync(`SELECT COUNT(*) AS n FROM ${table}`)).n;

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

await step('migrations 1 à 5 sur une base neuve', async () => {
  for (const m of MIGRATIONS) {
    raw.exec(m.sql);
    raw.exec(`PRAGMA user_version = ${m.version}`);
  }
  assert.equal(MIGRATIONS.length, 5);
  assert.equal(raw.prepare('PRAGMA user_version').get().user_version, 5);
});

await step('données de départ', async () => {
  await seedIfNeeded(db);
  assert.equal(await getSetting(db, 'seed_version'), '3');
  assert.ok((await count('countries')) > 50);
  assert.equal(await count('questions'), 10);
  assert.equal(await count('topics'), 10);
  assert.equal(await count('lessons'), 15);
  assert.equal(await count('exam_editions'), 3);
  assert.equal(await count('exam_requirements'), 18);
  assert.equal((await db.getFirstAsync("SELECT pilot FROM countries WHERE iso2='CM'")).pilot, 1);
  assert.equal((await db.getFirstAsync("SELECT COUNT(*) AS n FROM countries WHERE pilot=1")).n, 1);
});

await step('données de départ rejouées sans doublon', async () => {
  const before = [await count('questions'), await count('choices'), await count('exam_requirements'), await count('lessons')];
  await setSetting(db, 'seed_version', '0');
  await seedIfNeeded(db);
  assert.deepEqual([await count('questions'), await count('choices'), await count('exam_requirements'), await count('lessons')], before);
});

await step('onboarding puis profil', async () => {
  await finishOnboarding(db, {
    lang: 'fr', displayName: 'Awa', countryId: 'c_ZZ', examId: 'e_ZZ_DEMO-FP',
    examDate: inDays(90), dailyMinutes: 60, diagnosticRatio: 0.5,
  });
  const p = await loadProfile(db);
  assert.equal(p.displayName, 'Awa');
  await saveProfile(db, p.id, { displayName: ' Awa  K ', region: 'Littoral', city: 'Douala', educationLevel: 'bac', series: 'C', diplomas: ['Bac C', 'bac c', 'Licence'] });
  const q = await loadProfile(db);
  assert.equal(q.displayName, 'Awa K');
  assert.equal(q.city, 'Douala');
  assert.equal(q.educationLevel, 'bac');
  assert.deepEqual(q.diplomas, ['Bac C', 'Licence']);
  await assert.rejects(() => saveProfile(db, p.id, { ...q, displayName: '   ' }), /name_required/);
  assert.ok((await count('sync_queue')) >= 1);
});

await step('plusieurs concours visés', async () => {
  let goals = await listGoals(db, 'fr');
  assert.equal(goals.length, 1);
  assert.ok(goals[0].primary);
  await addGoal(db, { lang: 'fr', examId: 'e_ZZ_DEMO-SANTE', examDate: inDays(120), dailyMinutes: 45, primary: false });
  await assert.rejects(() => addGoal(db, { lang: 'fr', examId: 'e_ZZ_DEMO-SANTE', examDate: inDays(120), dailyMinutes: 45, primary: false }), /duplicate/);
  await assert.rejects(() => addGoal(db, { lang: 'fr', examId: 'e_ZZ_DEMO-SECU', examDate: '2020-01-01', dailyMinutes: 45, primary: false }), /bad_date/);
  goals = await listGoals(db, 'fr');
  assert.equal(goals.length, 2);
  assert.equal(goals.filter((g) => g.primary).length, 1);
  assert.equal(goals[0].examId, 'e_ZZ_DEMO-FP');
  const santé = goals.find((g) => g.examId === 'e_ZZ_DEMO-SANTE');
  await setPrimaryGoal(db, santé.id);
  goals = await listGoals(db, 'fr');
  assert.equal(goals[0].examId, 'e_ZZ_DEMO-SANTE');
  assert.equal(goals.filter((g) => g.primary).length, 1);
  assert.equal(await count('study_plans'), 2);
  const fp = goals.find((g) => g.examId === 'e_ZZ_DEMO-FP');
  await removeGoal(db, fp.id);
  assert.equal((await listGoals(db, 'fr')).length, 1);
  assert.equal(await count('study_plans'), 1);
  await assert.rejects(() => removeGoal(db, santé.id), /cannot_remove/);
  await addGoal(db, { lang: 'fr', examId: 'e_ZZ_DEMO-FP', examDate: inDays(90), dailyMinutes: 60, primary: false });
});

await step('catalogue : pays, liste, fiche, alertes, dates à venir', async () => {
  const countries = await listCatalogCountries(db, 'fr');
  assert.deepEqual(countries.filter((c) => c.examCount > 0).map((c) => c.iso2).sort(), ['CM', 'ZZ']);
  const cm = await listCatalogExams(db, 'c_CM', 'fr');
  assert.deepEqual(cm.map((e) => e.code).sort(), ['ENSPD', 'ENSPY']);
  assert.ok(cm.every((e) => !e.verified && e.phase === 'unknown' && !e.isExample));
  const zz = await listCatalogExams(db, 'c_ZZ', 'fr');
  assert.equal(zz.length, 3);
  assert.ok(zz.every((e) => e.isExample && e.phase !== 'unknown'));
  const sheet = await loadExamSheet(db, 'e_ZZ_DEMO-FP', 'fr');
  assert.equal(sheet.editions.length, 1);
  assert.equal(sheet.current.year, 2027);
  assert.equal(sheet.conditions.length, 3);
  assert.equal(sheet.documents.length, 3);
  assert.equal(sheet.papers.length, 3);
  assert.equal(sheet.subscribed, false);
  assert.equal(await loadExamSheet(db, 'inconnu', 'fr'), null);
  const enspy = await loadExamSheet(db, 'e_CM_ENSPY', 'fr');
  assert.equal(enspy.editions.length, 0);
  assert.equal(enspy.officialSite, null);
  await setExamAlert(db, 'e_CM_ENSPY', true);
  await setExamAlert(db, 'e_CM_ENSPY', true);
  assert.equal(await count('exam_alerts'), 1);
  assert.equal((await loadExamSheet(db, 'e_CM_ENSPY', 'fr')).subscribed, true);
  assert.equal((await listCatalogExams(db, 'c_CM', 'fr')).find((e) => e.code === 'ENSPY').subscribed, true);
  const dl = await loadUpcomingDeadlines(db, 'fr', 3650);
  assert.ok(dl.length >= 3 && dl.every((d) => d.examId.startsWith('e_ZZ_')));
  assert.ok(dl.every((d, i) => i === 0 || dl[i - 1].daysLeft <= d.daysLeft));
  await setExamAlert(db, 'e_CM_ENSPY', false);
  assert.equal(await count('exam_alerts'), 0);
});

await step('cours, formules et progression', async () => {
  const topics = await listTopics(db, 's_mathematiques', 'fr');
  assert.equal(topics.length, 4);
  assert.ok(topics.every((t) => t.lessonCount >= 1 && t.hasFormulas));
  const topic = await loadTopic(db, 't_algebre', 'fr');
  assert.equal(topic.lessons.length, 2);
  assert.ok(topic.formulas.includes('Second degré'));
  assert.ok(topic.lessons.every((l) => !l.reviewed && !l.completed));
  assert.equal((await listTopics(db, 's_institutions', 'fr'))[0].hasFormulas, false);
  const lesson = await loadLesson(db, 'l_algebre_0', 'fr');
  assert.equal(lesson.prevId, null);
  assert.equal(lesson.nextId, 'l_algebre_1');
  assert.ok(lesson.body.includes('\\Delta'));
  assert.equal((await loadLesson(db, 'l_algebre_1', 'fr')).nextId, null);
  assert.equal(await loadLesson(db, 'nope', 'fr'), null);
  await setLessonCompleted(db, 'l_algebre_0', true);
  assert.equal((await loadLesson(db, 'l_algebre_0', 'fr')).completed, true);
  assert.equal((await listTopics(db, 's_mathematiques', 'fr'))[0].completedCount, 1);
  await setLessonCompleted(db, 'l_algebre_0', false);
  assert.equal((await loadLesson(db, 'l_algebre_0', 'fr')).completed, false);
});

let wrongQuestion;
await step('annales classées et corrigés', async () => {
  const countries = await listAnnaleCountries(db, 'fr');
  assert.equal(countries.length, 1);
  const exams = await listAnnales(db, 'c_ZZ', 'fr');
  assert.equal(exams.length, 2);
  assert.ok(exams.every((e) => e.isExample && e.papers[0].year === 2026));
  assert.deepEqual(await listAnnales(db, 'c_CM', 'fr'), []);
  const paper = await loadAnnalePaper(db, 'pp_fp2026cg', 'fr');
  assert.equal(paper.questions.length, 6);
  assert.deepEqual(paper.questions.map((q) => q.kind), ['single', 'true_false', 'single', 'single', 'multiple', 'numeric']);
  for (const q of paper.questions) {
    assert.ok(q.explanation.length > 0);
    if (q.kind === 'multiple') assert.equal(q.choices.filter((c) => c.correct).length, 2);
    else if (q.choices.length) assert.equal(q.choices.filter((c) => c.correct).length, 1);
  }
  assert.equal(paper.questions[5].answerKey.numeric, 28.27);
  const sp = await loadAnnalePaper(db, 'pp_sante2026sp', 'fr');
  assert.deepEqual(sp.questions.map((q) => q.kind), ['numeric', 'single', 'single', 'short_text']);
  // chaque question de démonstration est bien corrigée par le moteur
  const opts = { negativeMarking: 0, partialCredit: true };
  for (const q of [...paper.questions, ...sp.questions]) {
    const input = q.choices.length
      ? { picked: q.choices.filter((c) => c.correct).map((c) => c.id), text: '' }
      : { picked: [], text: String(q.answerKey.numeric ?? q.answerKey.accepted[0]) };
    assert.equal(gradeQuestion(toGradable(q), toUserAnswer(q, input), opts).status, 'correct', q.id);
  }
  wrongQuestion = paper.questions[2];
});

await step('carnet d’erreurs : ajout, révision, maîtrise', async () => {
  const opts = { negativeMarking: 0, partialCredit: true };
  const wrongChoice = wrongQuestion.choices.find((c) => !c.correct);
  const result = gradeQuestion(toGradable(wrongQuestion), toUserAnswer(wrongQuestion, { picked: [wrongChoice.id], text: '' }), opts);
  assert.equal(result.status, 'wrong');
  const type = await recordPractice(db, wrongQuestion, result, 20000);
  assert.ok(['gap', 'hasty', 'slow', 'careless'].includes(type));
  assert.equal(await recordPractice(db, wrongQuestion, result, 20000), null, 'déjà dans le carnet');

  let nb = await loadNotebook(db, 'fr');
  assert.equal(nb.total, 1);
  assert.equal(nb.due, 0);
  assert.equal(nb.items[0].wrongCount, 2);
  assert.deepEqual(await loadDueQuestions(db, 'fr'), []);

  const stats = await db.getFirstAsync('SELECT * FROM topic_stats WHERE topic_id = ?', [wrongQuestion.topicId]);
  assert.equal(stats.attempts, 2);
  assert.equal(stats.correct, 0);
  assert.ok(stats.mastery < 0.3);

  // une réponse laissée vide ne compte pas
  const blank = gradeQuestion(toGradable(wrongQuestion), null, opts);
  assert.equal(await recordPractice(db, wrongQuestion, blank, 1000), null);
  assert.equal((await db.getFirstAsync('SELECT attempts FROM topic_stats WHERE topic_id = ?', [wrongQuestion.topicId])).attempts, 2);

  // la question devient due : révision réussie plusieurs fois
  const past = () => raw.prepare('UPDATE error_notebook SET due_at = ?').run(Date.now() - 1000);
  past();
  assert.equal((await loadDueQuestions(db, 'fr')).length, 1);
  assert.equal((await loadNotebook(db, 'fr')).due, 1);
  await submitReview(db, wrongQuestion.id, true);
  let e = await db.getFirstAsync('SELECT * FROM error_notebook');
  assert.equal(e.reps, 1); assert.equal(e.mastered, 0);
  assert.ok(e.due_at > Date.now());
  for (let i = 0; i < 3; i += 1) { past(); await submitReview(db, wrongQuestion.id, true); }
  e = await db.getFirstAsync('SELECT * FROM error_notebook');
  assert.equal(e.mastered, 1);
  assert.equal((await loadNotebook(db, 'fr')).mastered, 1);
  assert.equal((await loadNotebook(db, 'fr')).due, 0);

  // une nouvelle erreur sort la question de « maîtrisée »
  await recordPractice(db, wrongQuestion, result, 20000);
  e = await db.getFirstAsync('SELECT * FROM error_notebook');
  assert.equal(e.mastered, 0);
  await removeFromNotebook(db, wrongQuestion.id);
  assert.equal(await count('error_notebook'), 0);
  await recordPractice(db, wrongQuestion, result, 20000);
});

await step('consentements, export puis suppression complète', async () => {
  await saveConsent(db, 'terms', true);
  await saveConsent(db, 'privacy', true);
  await saveConsent(db, 'ai', true);
  assert.equal((await loadConsents(db)).ai.granted, true);

  const data = await exportUserData(db);
  assert.equal(data.format, 'mozlearn-export');
  assert.equal(data.tables.users.length, 1);
  assert.equal(data.tables.user_goals.length, 2);
  assert.equal(data.tables.error_notebook.length, 1);
  assert.ok(data.tables.topic_stats.length >= 1);
  assert.ok(data.tables.study_plan_items.length > 10);
  assert.equal(JSON.stringify(data).includes('token'), false);
  assert.ok((await count('sync_queue')) > 0);

  await db.runAsync('UPDATE users SET remote_id = ? WHERE 1 = 1', ['remote-42']);
  await deleteAllUserData(db);
  for (const t of ['users', 'user_goals', 'study_plans', 'study_plan_items', 'topic_stats', 'error_notebook', 'lesson_progress', 'exam_alerts', 'sync_queue']) {
    assert.equal(await count(t), 0, t);
  }
  assert.equal(await getSetting(db, 'current_user_id'), null);
  assert.equal(await getSetting(db, 'consents'), null);
  assert.equal(await getSetting(db, 'seed_version'), '3', 'le contenu de départ reste');
  assert.ok((await getSetting(db, 'pending_remote_deletion')).includes('remote-42'));
  assert.equal(await count('questions'), 10, 'le contenu reste');
  assert.deepEqual(raw.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal((await exportUserData(db)).tables.users, undefined);
});

console.log(`\n${n} parcours réussis sur une vraie base SQLite`);
