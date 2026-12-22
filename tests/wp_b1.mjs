// Tests du lot b1 (catalogue des concours + intégrité). Base SQLite réelle via tests/helpers/db.mjs.
import assert from 'node:assert/strict';
import { createTestDb } from './helpers/db.mjs';
import { seedB1, ALL_EXAMS, DEFAULT_DATA } from '../features/catalog2/seed.ts';
import { filterExams, sortExams, residenceMatch, normalize } from '../features/catalog2/filters.ts';
import { buildCalendar, groupByMonth, nextKeyDate, dueReminders, nextEstimateMonth, endOf } from '../features/catalog2/calendar.ts';
import { computeBases, examBaseShares, examsWithoutBase } from '../features/catalog2/bases.ts';
import { compareExams, cellText, rowDiffers } from '../features/catalog2/compare.ts';
import { checkEligibility, recommend, ageOn } from '../features/catalog2/eligibility.ts';
import {
  watermarkId, watermarkTiles, integrityReminderDue, detectAnomalies, detectBurst, checkLink, CHARTER_VERSION, REMINDER_COOLDOWN_MS,
} from '../features/catalog2/integrity.ts';
import { validateReport, MockReportTransport } from '../features/catalog2/reports.ts';
import { lastWeekPlan, progress, dossierChecklist } from '../features/catalog2/dayj.ts';
import * as repo from '../features/catalog2/repository.ts';
import { MIGRATIONS } from '../db/migrations.ts';

let n = 0;
const test = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const TODAY = '2026-12-12';

const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, country_id, created_at, updated_at) VALUES ('u1', 'Test', 'c_CM', 1, 1)");
await db.runAsync("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('current_user_id', 'u1')");
const scalar = async (sql, p = []) => Object.values(await db.getFirstAsync(sql, p))[0];

await test('migrations du lot : plage 20-29, tables créées', async () => {
  const mine = MIGRATIONS.filter((m) => m.version >= 20 && m.version < 30).map((m) => m.version);
  assert.deepEqual(mine, [20, 21, 22]);
  for (const t of ['ex_ext', 'ex_events', 'ex_bases', 'b1_choices', 'b1_charter']) assert.ok(await db.getFirstAsync(`SELECT name FROM sqlite_master WHERE name = ?`, [t]), t);
});

await test('seed : recensement intégré, verified = 0, cohérence des familles et socles', async () => {
  assert.equal(await scalar('SELECT COUNT(*) FROM ex_families'), 11);
  assert.equal(await scalar('SELECT COUNT(*) FROM ex_bases'), 8);
  assert.equal(await scalar('SELECT COUNT(*) FROM ex_matters'), 15);
  assert.equal(await scalar('SELECT COUNT(*) FROM ex_ext'), ALL_EXAMS.length);
  assert.equal(await scalar("SELECT COUNT(*) FROM exams e JOIN ex_ext x ON x.exam_id = e.id WHERE e.verified = 1"), 0);
  // matrice : Français / contraction est central en F3
  assert.equal(await scalar("SELECT level FROM ex_family_matters WHERE matter_code = 'francais' AND family_code = 'F3'"), 'central');
  assert.equal(await scalar("SELECT level FROM ex_family_matters WHERE matter_code = 'droit' AND family_code = 'F6'"), 'partial');
  // tous les concours du Cameroun du recensement (14 lignes + ENSPD)
  const cm = await scalar("SELECT COUNT(*) FROM exams e JOIN ex_ext x ON x.exam_id = e.id WHERE e.country_id = 'c_CM'");
  assert.equal(cm, 15);
  // le pays « régional » est masqué des listes de pays
  assert.equal(await scalar("SELECT active FROM countries WHERE id = 'c_INT'"), 0);
  // chaque fiche indique la source et la date de vérification, « à confirmer » partout
  assert.equal(await scalar('SELECT COUNT(*) FROM ex_ext WHERE last_checked IS NULL OR source_label IS NULL OR to_confirm != 1'), 0);
});

await test('seed : idempotent (2 exécutions = mêmes comptes) et ne touche pas aux fiches existantes', async () => {
  const before = {};
  for (const t of ['exams', 'ex_events', 'ex_stats', 'ex_base_links', 'topics', 'exam_topics', 'exam_papers', 'ex_docs', 'exam_requirements', 'exam_editions']) before[t] = await scalar(`SELECT COUNT(*) FROM ${t}`);
  const desc = await scalar("SELECT description_i18n FROM exams WHERE id = 'e_CM_ENSPY'");
  await db.withTransactionAsync(() => seedB1(db, Date.now() + 1000));
  for (const t of Object.keys(before)) assert.equal(await scalar(`SELECT COUNT(*) FROM ${t}`), before[t], t);
  assert.equal(await scalar("SELECT description_i18n FROM exams WHERE id = 'e_CM_ENSPY'"), desc);
  assert.equal(await scalar('SELECT COUNT(*) FROM ex_date_changes'), 0, 'aucune modification de date sans changement de données');
  assert.equal(await scalar("SELECT COUNT(*) FROM exams WHERE code LIKE 'DEMO-%'"), 3);
});

await test('seed : un changement de date est consigné (suivi des mises à jour) et verified n’est pas écrasé', async () => {
  await db.runAsync("UPDATE exams SET verified = 1 WHERE id = 'e_INT_ISE-CL-AS'");
  const data = structuredClone(DEFAULT_DATA);
  const ise = data.exams.find((e) => e.code === 'ISE-CL-AS');
  ise.events.find((e) => e.k === 'exam').a = '2026-04-14';
  ise.events.push({ k: 'other', a: '2026-05-05', l: 'ajout' });
  await db.withTransactionAsync(() => seedB1(db, 5000, data));
  const ch = await db.getAllAsync("SELECT change, event_kind, old_start, new_start FROM ex_date_changes ORDER BY change");
  assert.deepEqual(ch.map((c) => c.change), ['added', 'changed']);
  assert.equal(ch.find((c) => c.change === 'changed').old_start, '2026-04-07');
  assert.equal(ch.find((c) => c.change === 'changed').new_start, '2026-04-14');
  assert.equal(await scalar("SELECT verified FROM exams WHERE id = 'e_INT_ISE-CL-AS'"), 1, 'verified conservé');
  const list = await repo.recentChanges(db, 'fr', { since: 0 });
  assert.equal(list.length, 2);
  await db.withTransactionAsync(() => seedB1(db, 6000)); // retour aux données d'origine : changement inverse + suppression
  assert.equal((await repo.recentChanges(db, 'fr', { since: 5500 })).length, 2);
  await db.runAsync("UPDATE exams SET verified = 0 WHERE id = 'e_INT_ISE-CL-AS'");
  await db.runAsync('DELETE FROM ex_date_changes');
});

await test('ISE cycle long / AS : épreuves, coefficients, éliminatoire, conditions, écoles', async () => {
  const s = await repo.loadSheet2(db, 'e_INT_ISE-CL-AS', 'fr', TODAY);
  assert.deepEqual(s.papers.map((p) => [p.key, p.coef, p.durationMin]), [['maths1', 30, 240], ['og', 25, 180], ['maths2', 30, 180], ['contraction', 15, 180]]);
  assert.equal(s.papers.reduce((a, p) => a + p.coef, 0), 100);
  const m1 = s.papers[0];
  assert.equal(m1.eliminatory, true);
  assert.deepEqual([m1.rule.kind, m1.rule.threshold, m1.rule.scale, m1.rule.weight], ['eliminatory_part', 6, 10, 0.2]);
  assert.equal(m1.scaleKnown, false, 'barème non communiqué : pas de /20 inventé');
  assert.ok(s.conditions.some((c) => c.includes('31 décembre 2003')));
  assert.ok(s.conditions.some((c) => c.includes('100')));
  assert.deepEqual(s.schools.map((x) => x.code), ['ENSAE', 'ENSEA', 'ISSEA']);
  assert.equal(s.schools.find((x) => x.code === 'ENSEA').recruits, 'AS');
  assert.equal(s.row.verified, false);
  assert.match(s.sourceLabel, /Recensement/);
  assert.equal(s.programCount, 9);
  assert.equal(s.docCount, 9);
  assert.ok(s.notes.some((x) => x.kind === 'results' && x.text.includes('Aucune note')));
  assert.equal(s.row.nextDate, null, 'dates 2026 passées au 12/12/2026');
  assert.equal(s.row.estMonth, '2027-01');
});

await test('ISE option économie : filtrante, anglais QCM, 3 tentatives, né après 1999', async () => {
  const s = await repo.loadSheet2(db, 'e_INT_ISE-ECO', 'fr', TODAY);
  assert.deepEqual(s.papers.map((p) => [p.key, p.coef, p.durationMin]), [['og', 15, 240], ['maths1', 30, 240], ['eco', 30, 240], ['maths2', 20, 180], ['anglais', 5, 60]]);
  assert.equal(s.papers.reduce((a, p) => a + p.coef, 0), 100);
  const mf = s.papers.find((p) => p.key === 'maths1');
  assert.deepEqual([mf.rule.kind, mf.rule.threshold], ['filter', 5]);
  const en = s.papers.find((p) => p.key === 'anglais');
  assert.deepEqual([en.format, en.questions, en.maxScore, en.negative, en.scaleKnown], ['qcm', 75, 20, 0, true]);
  assert.ok(s.conditions.some((c) => c.includes('31 décembre 1999')));
  assert.ok(s.conditions.some((c) => c.includes('trois fois')));
  assert.equal(s.schools.length, 4);
  assert.ok(s.changelog.some((c) => c.text.includes('anglais')));
  assert.ok(s.note.includes('30 janv'), 'écart recensement / brochure signalé');
});

await test('programme officiel : chapitres liés à topics / exam_topics', async () => {
  const cl = await repo.loadProgram(db, 'e_INT_ISE-CL-AS', 'fr');
  assert.deepEqual(cl.map((s) => s.name).slice(0, 3), ['Nombres complexes', 'Fonction numérique d’une variable réelle', 'Suites numériques']);
  assert.ok(cl.every((s) => s.items.length > 0 && s.subject === 'mathematiques'));
  const eco = await repo.loadProgram(db, 'e_INT_ISE-ECO', 'fr');
  assert.equal(eco.filter((s) => s.subject === 'mathematiques').length, 10);
  assert.equal(eco.filter((s) => s.subject === 'economie').length, 9);
  assert.equal(eco.filter((s) => s.subject === 'anglais').length, 3);
  assert.equal(await scalar("SELECT COUNT(*) FROM exam_topics WHERE exam_id = 'e_INT_ISE-CL-AS'"), 9);
  assert.equal(await scalar("SELECT COUNT(*) FROM topics WHERE id LIKE 't_b1_%'"), 9 + 22);
});

await test('annales : métadonnées seulement (url vide, taille inconnue) et fiches méthode du jury', async () => {
  const docs = await repo.loadDocs(db, 'e_INT_ISE-CL-AS');
  assert.equal(docs.length, 9);
  assert.ok(docs.every((d) => d.url === '' && d.sizeBytes === null));
  assert.deepEqual(new Set(docs.map((d) => d.kind)), new Set(['subject', 'solution', 'jury_report']));
  await db.runAsync("UPDATE ex_docs SET url = 'https://exemple.invalid/p.pdf' WHERE id = 'd_ise_2026_jury'");
  await db.withTransactionAsync(() => seedB1(db, 9000));
  assert.equal(await scalar("SELECT url FROM ex_docs WHERE id = 'd_ise_2026_jury'"), 'https://exemple.invalid/p.pdf', 'url renseignée non écrasée');
  await db.runAsync("UPDATE ex_docs SET url = '' WHERE id = 'd_ise_2026_jury'");
  const cards = await repo.loadMethods(db, 'e_INT_ISE-CL-AS');
  assert.equal(cards.length, 9);
  assert.ok(cards[1].points.some((p) => p.includes('inférieure à 6')));
});

await test('filtres : pays de résidence, famille, niveau, popularité, date, recherche', async () => {
  const rows = await repo.loadExamRows(db, 'fr', TODAY);
  assert.equal(rows.length, ALL_EXAMS.length);
  const cm = filterExams(rows, { residence: 'CM' });
  assert.ok(cm.some((r) => r.code === 'ENAM'));
  assert.ok(!cm.some((r) => r.hostIso === 'SN'), 'concours sénégalais exclus pour un résident du Cameroun');
  assert.ok(cm.some((r) => r.code === 'ISE-CL-AS'), 'ISE : le Cameroun est un pays listé');
  assert.ok(!cm.some((r) => r.code === 'BCEAO'), 'UEMOA : pas le Cameroun');
  assert.ok(cm.some((r) => r.code === 'BEAC'));
  assert.ok(!filterExams(rows, { residence: 'CM' }).some((r) => r.code === 'EAMAC'), 'liste non détaillée exclue par défaut');
  assert.ok(filterExams(rows, { residence: 'CM', includeMaybe: true }).some((r) => r.code === 'EAMAC'));
  assert.equal(residenceMatch(rows.find((r) => r.code === 'ONU-YPP'), 'GH'), 'maybe');
  assert.ok(filterExams(rows, { family: 'F3' }).every((r) => r.families.includes('F3')));
  assert.ok(filterExams(rows, { level: 'licence' }).length > 3);
  assert.ok(filterExams(rows, { minPop: 5 }).every((r) => r.pop === 5));
  assert.deepEqual(filterExams(rows, { query: 'polytechnique de yaounde' }).map((r) => r.code), ['ENSPY']);
  assert.equal(normalize('  É  l’École '), 'e l ecole');
  const q = filterExams(rows, { dateFrom: '2027-01-01', dateTo: '2027-01-31' });
  assert.ok(q.some((r) => r.code === 'ISE-CL-AS') && q.some((r) => r.code === 'EMIA'));
  const byDate = sortExams(rows, 'date');
  assert.equal(byDate[0].code, 'CAFOP'); // inscriptions estimées en décembre 2026 (projection)
  const byPop = sortExams(rows, 'popularity');
  assert.equal(byPop[0].pop, 5);
});

await test('calendrier intelligent : à venir, estimation vs confirmée, compte à rebours, groupes', async () => {
  const events = await repo.loadCalendarEvents(db);
  const cal = buildCalendar(events, { today: TODAY, horizonDays: 400 });
  assert.ok(cal.every((e) => e.upcoming));
  const rdc = cal.find((e) => e.examId === 'e_CD_ENA' && e.kind === 'oral');
  assert.equal(rdc.daysLeft, 128);
  assert.equal(rdc.mention, 'confirmed');
  const est = cal.find((e) => e.examId === 'e_INT_ISE-CL-AS' && e.kind === 'exam');
  assert.equal(est.mention, 'estimate');
  assert.equal(est.daysLeft, null);
  assert.ok(!cal.some((e) => e.examId === 'e_CD_ENA' && e.estimate && e.kind === 'exam' && e.month === '2026-12'), 'écrit du 6 déc. passé');
  const grouped = groupByMonth(cal);
  assert.ok(grouped[0].month <= grouped[grouped.length - 1].month);
  const next = nextKeyDate(events.filter((e) => e.examId === 'e_CD_ENA'), TODAY);
  assert.equal(next.start, '2027-04-19');
  assert.equal(nextKeyDate(events.filter((e) => e.examId === 'e_INT_ISE-ECO'), TODAY), null);
  assert.equal(nextEstimateMonth(events.filter((e) => e.examId === 'e_CI_CAFOP'), TODAY), '2026-12');
  assert.equal(endOf({ start: '2027-02', end: null, precision: 'month' }), '2027-02-28');
  // une estimation est masquée si une date confirmée existe la même année pour le même type
  const mix = [
    { id: 'a', examId: 'x', kind: 'exam', start: '2027-04-10', end: null, precision: 'day', reliability: 'confirmed', estimate: false, approx: false, label: null },
    { id: 'b', examId: 'x', kind: 'exam', start: '2027-04', end: null, precision: 'month', reliability: 'estimate', estimate: true, approx: false, label: null },
  ];
  assert.deepEqual(buildCalendar(mix, { today: TODAY }).map((e) => e.id), ['a']);
  assert.deepEqual(buildCalendar(mix, { today: TODAY, kinds: ['reg_open'] }), []);
  // filtre par pays de résidence appliqué sur la liste des concours
  const rows = await repo.loadExamRows(db, 'fr', TODAY);
  const ids = new Set(filterExams(rows, { residence: 'SN' }).map((r) => r.id));
  assert.ok(cal.filter((e) => ids.has(e.examId)).every((e) => !e.examId.startsWith('e_CM_')));
});

await test('rappels : J-30..J, aucune date passée, estimation une seule fois', async () => {
  const ev = (o) => ({ id: 'e1', examId: 'x', kind: 'reg_close', start: '2027-02-06', end: null, precision: 'day', reliability: 'confirmed', estimate: false, approx: false, label: null, ...o });
  assert.deepEqual(dueReminders([ev({})], '2027-01-07').map((d) => d.offset), [30]);
  assert.deepEqual(dueReminders([ev({})], '2027-02-05').map((d) => d.offset), [1]);
  assert.deepEqual(dueReminders([ev({})], '2027-02-06').map((d) => d.offset), [0]);
  assert.deepEqual(dueReminders([ev({})], '2027-02-08'), []);
  assert.deepEqual(dueReminders([ev({})], '2027-01-10'), []);
  const est = ev({ id: 'e2', start: '2027-02', precision: 'month', estimate: true });
  assert.equal(dueReminders([est], '2027-01-15').length, 1);
  assert.equal(dueReminders([est], '2027-02-15').length, 0);
  assert.equal(dueReminders([ev({ kind: 'results' })], '2027-02-06').length, 0);
});

await test('alertes : notifications dans l’application (idempotentes), via reminders', async () => {
  await repo.setExamAlert(db, 'e_CD_ENA', true);
  assert.equal(await repo.generateDueNotifications(db, '2027-03-20'), 1); // J-30 de l'oral du 19 avril
  assert.equal(await repo.generateDueNotifications(db, '2027-03-20'), 0, 'idempotent');
  const nt = await db.getFirstAsync("SELECT kind, data FROM notifications WHERE user_id = 'u1'");
  assert.equal(nt.kind, 'exam_deadline');
  assert.equal(JSON.parse(nt.data).offset, 30);
  await repo.setRemindersEnabled(db, false);
  assert.equal(await repo.generateDueNotifications(db, '2027-04-12'), 0, 'rappels désactivés');
  assert.equal(await repo.remindersEnabled(db), false);
  await repo.setRemindersEnabled(db, true);
  assert.equal(await repo.generateDueNotifications(db, '2027-04-12'), 1); // J-7
  assert.equal(await scalar("SELECT COUNT(*) FROM reminders WHERE id = 'b1_rem_u1'"), 1);
});

await test('socles A à H : pondération par coefficients, repli indicatif, concours multiples', async () => {
  const sel = await repo.loadSelectedExams(db, ['e_INT_ISE-CL-AS']);
  const w = computeBases(sel);
  assert.deepEqual(w.map((x) => [x.base, Math.round(x.weight * 100), x.basis]), [['A', 60, 'coef'], ['C', 40, 'coef']]);
  const two = computeBases(await repo.loadSelectedExams(db, ['e_INT_ISE-CL-AS', 'e_INT_ISE-ECO']));
  const total = two.reduce((s, x) => s + x.weight, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.deepEqual(two.map((x) => x.base).sort(), ['A', 'B', 'C', 'E', 'G']);
  assert.equal(two.find((x) => x.base === 'C').weight, (0.4 + 0.15) / 2);
  // concours sans coefficients : répartition indicative (F6 -> socles C partiel et F plein)
  const secu = computeBases(await repo.loadSelectedExams(db, ['e_CM_DGSN']));
  assert.ok(secu.every((x) => x.basis === 'indicative'));
  assert.ok(secu.find((x) => x.base === 'F').weight > secu.find((x) => x.base === 'C').weight);
  // sélection mixte
  const mixed = computeBases(await repo.loadSelectedExams(db, ['e_INT_ISE-CL-AS', 'e_CM_DGSN']));
  assert.equal(mixed.find((x) => x.base === 'C').basis, 'mixed');
  assert.deepEqual(computeBases([]), []);
  assert.deepEqual(examsWithoutBase([{ examId: 'z', papers: [], links: [] }]), ['z']);
  assert.deepEqual(examBaseShares({ examId: 'z', papers: [{ coef: 2, base: 'A' }, { coef: 2, base: null }], links: [] }).shares, { A: 1 });
  // choix persistés
  await repo.setChoice(db, 'e_INT_ISE-CL-AS', true);
  await repo.setChoice(db, 'e_CM_DGSN', true);
  assert.deepEqual(await repo.listChoices(db), ['e_INT_ISE-CL-AS', 'e_CM_DGSN']);
  await repo.setChoice(db, 'e_CM_DGSN', false);
  assert.deepEqual(await repo.listChoices(db), ['e_INT_ISE-CL-AS']);
  assert.ok(await scalar("SELECT COUNT(*) FROM sync_queue WHERE entity = 'b1_choices'") >= 3);
});

await test('comparateur : valeurs inconnues restent inconnues, ratio seulement si les deux chiffres existent', async () => {
  const cols = compareExams(await repo.loadCompareInputs(db, ['e_INT_ISE-CL-AS', 'e_INT_ISE-ECO', 'e_CM_FMSB', 'e_MA_CNC'], 'fr', TODAY));
  assert.equal(cols.length, 4);
  assert.equal(cols[0].totalCoef, 100);
  assert.equal(cols[0].totalMinutes, 240 + 180 + 180 + 180);
  assert.equal(cols[1].paperCount, 5);
  assert.equal(cols[2].totalCoef, null);
  assert.equal(cols[2].candidatesPerPlace, 40); // 10 000 candidats / 250 places (milieu de 200-300)
  assert.equal(cols[3].fee.amount, 50);
  assert.equal(cols[0].candidatesPerPlace, null);
  assert.equal(cellText(cols[0], 'fee'), null);
  assert.equal(cellText(cols[2], 'places'), '200–300');
  assert.ok(rowDiffers(cols, 'pop'));
});

await test('éligibilité : âge, série, niveau, pays, critères inconnus non présumés', async () => {
  assert.equal(ageOn('2004-01-01', '2026-12-12'), 22);
  const rows = await repo.loadExamRows(db, 'fr', TODAY);
  const crit = await repo.loadCriteria(db);
  const full = rows.map((r) => ({ ...r, criteria: crit.get(r.id) ?? [] }));
  const ise = full.find((r) => r.code === 'ISE-CL-AS');
  const ok = checkEligibility({ birthDate: '2005-05-05', level: 'bac', series: 'c', countryIso: 'CM' }, ise, TODAY);
  assert.equal(ok.verdict, 'eligible');
  const old = checkEligibility({ birthDate: '2003-12-31', level: 'bac', series: 'D', countryIso: 'CM' }, ise, TODAY);
  assert.equal(old.verdict, 'not_eligible');
  assert.ok(old.checks.some((c) => c.code === 'born_after' && c.status === 'fail'));
  assert.equal(checkEligibility({ birthDate: '2005-05-05', level: 'bac', series: 'A', countryIso: 'CM' }, ise, TODAY).verdict, 'not_eligible');
  assert.equal(checkEligibility({ level: 'bac', countryIso: 'CM' }, ise, TODAY).verdict, 'unknown');
  assert.equal(checkEligibility({ birthDate: '2005-05-05', level: 'bepc', series: 'C', countryIso: 'CM' }, ise, TODAY).verdict, 'not_eligible');
  assert.equal(checkEligibility({ birthDate: '2005-05-05', level: 'bac', series: 'C', countryIso: 'ML' }, ise, TODAY).verdict, 'unknown'.replace('unknown', 'unknown'));
  const infas = full.find((r) => r.code === 'INFAS' && r.hostIso === 'CI');
  assert.equal(checkEligibility({ birthDate: '2000-01-01', level: 'bepc', countryIso: 'CI' }, infas, TODAY).verdict, 'not_eligible'); // 26 ans
  const rec = recommend({ birthDate: '2005-05-05', level: 'bac', series: 'C', countryIso: 'CM' }, full, TODAY, 5);
  assert.ok(rec.length > 0 && rec.length <= 5);
  assert.ok(rec.every((r) => r.result.verdict !== 'not_eligible' && !r.exam.isExample));
  assert.ok(rec.every((r) => r.exam.hostIso === null || r.exam.hostIso === 'CM'));
});

await test('signalement : validation, hors-ligne en file, simulation libellée', async () => {
  assert.equal(validateReport({ kind: 'wrong_info', message: 'court' }), 'message_short');
  assert.equal(validateReport({ kind: 'wrong_info', message: 'x'.repeat(900) }), 'message_long');
  assert.equal(validateReport({ kind: 'bad', message: 'x'.repeat(20) }), 'kind');
  assert.equal(validateReport({ kind: 'scam', message: 'courte description' }), 'link_needed');
  assert.equal(validateReport({ kind: 'wrong_info', field: 'dates', message: 'La date des écrits est différente sur l’avis.' }), null);
  const draft = { kind: 'wrong_info', field: 'dates', message: 'La date des écrits est différente sur l’avis officiel.' };
  const r = await repo.submitReport(db, new MockReportTransport(), draft, 'e_INT_ISE-CL-AS');
  assert.equal(r.simulated, true);
  const failing = { submit: async () => { throw new Error('network'); } };
  const r2 = await repo.submitReport(db, failing, draft, 'e_INT_ISE-CL-AS');
  const list = await repo.listReports(db);
  assert.equal(list.length, 2);
  assert.deepEqual(list.map((x) => x.status).sort(), ['open', 'sent']);
  assert.ok(await scalar("SELECT COUNT(*) FROM sync_queue WHERE entity = 'b1_reports' AND entity_id = ?", [r2.id]) === 1);
  await assert.rejects(() => repo.submitReport(db, new MockReportTransport(), { kind: 'other', message: 'x' }, null), /message_short/);
});

await test('checklist du dossier, jour J, planning de la dernière semaine', async () => {
  const s = await repo.loadSheet2(db, 'e_INT_ISE-CL-AS', 'fr', TODAY);
  const items = await repo.loadChecklist(db, 'e_INT_ISE-CL-AS', s.documents);
  assert.equal(items.length, 1);
  await repo.setChecklistDone(db, 'e_INT_ISE-CL-AS', 'doc0', true);
  const again = await repo.loadChecklist(db, 'e_INT_ISE-CL-AS', s.documents);
  assert.equal(progress(again), 100);
  assert.equal(progress([]), 0);
  assert.deepEqual(dossierChecklist(['a', 'b']).map((x) => x.key), ['doc0', 'doc1']);
  await repo.saveDayJ(db, 'e_INT_ISE-CL-AS', { center: 'Lycée X', address: 'Rue 1', notes: 'arriver tôt' });
  assert.equal((await repo.loadDayJ(db, 'e_INT_ISE-CL-AS')).center, 'Lycée X');
  const plan = lastWeekPlan('2027-04-19', '2027-04-15');
  assert.deepEqual(plan.map((d) => d.offset), [4, 3, 2, 1, 0]);
  assert.equal(plan[plan.length - 1].focus, 'exam');
  assert.equal(lastWeekPlan('2027-04-19', '2027-03-01').length, 7);
});

await test('intégrité : filigrane, usage unique, rappel, anomalies, charte', async () => {
  assert.match(watermarkId('u1'), /^ML-[0-9A-Z]{6}$/);
  assert.notEqual(watermarkId('u1'), watermarkId('u2'));
  assert.ok(!watermarkId('u1').includes('u1'));
  const t1 = watermarkTiles('u1', 'doc:a', '12/12/2026');
  assert.deepEqual(t1, watermarkTiles('u1', 'doc:a', '12/12/2026'));
  assert.notDeepEqual(t1, watermarkTiles('u1', 'doc:b', '12/12/2026'));
  assert.equal(t1.length, 6);
  assert.ok(t1.every((t) => t.text.startsWith('ML-')));
  assert.equal(await repo.consumeSingleUse(db, 'subject', 's1', 1000), true);
  assert.equal(await repo.consumeSingleUse(db, 'subject', 's1', 2000), false);
  assert.equal(await repo.isSingleUseConsumed(db, 'subject', 's1'), true);
  assert.equal(await repo.isSingleUseConsumed(db, 'subject', 's2'), false);
  for (let i = 0; i < 6; i += 1) await repo.consumeSingleUse(db, 'subject', `b${i}`, 3000 + i * 1000);
  assert.ok((await repo.listIntegrityEvents(db)).some((e) => e.kind === 'rapid_consumption' && e.severity === 'warning'));
  assert.equal(detectBurst([1, 100000, 200000]), null);
  const now = 10 * REMINDER_COOLDOWN_MS;
  assert.equal(integrityReminderDue({ sensitive: false, charterVersion: null, lastShownAt: null, now }), false);
  assert.equal(integrityReminderDue({ sensitive: true, charterVersion: null, lastShownAt: now, now }), true);
  assert.equal(integrityReminderDue({ sensitive: true, charterVersion: CHARTER_VERSION, lastShownAt: now - 1000, now }), false);
  assert.equal(integrityReminderDue({ sensitive: true, charterVersion: CHARTER_VERSION, lastShownAt: now - REMINDER_COOLDOWN_MS, now }), true);
  assert.equal((await repo.charterStatus(db)).version, null);
  await repo.acceptCharter(db);
  assert.equal((await repo.charterStatus(db)).version, CHARTER_VERSION);
  assert.ok((await repo.lastReminderShown(db)) > 0);
  const fast = Array.from({ length: 10 }, (_, i) => ({ timeMs: 500, answer: 'A', correct: i % 2 === 0 }));
  assert.deepEqual(detectAnomalies(fast).map((a) => a.code).sort(), ['too_fast', 'uniform_answers']);
  assert.deepEqual(detectAnomalies(fast.slice(0, 5)), [], 'trop peu de réponses : aucun indice');
  const perfect = Array.from({ length: 10 }, (_, i) => ({ timeMs: 2000, answer: 'ABCD'[i % 4], correct: true }));
  assert.deepEqual(detectAnomalies(perfect).map((a) => a.code), ['perfect_fast']);
  const normal = Array.from({ length: 12 }, (_, i) => ({ timeMs: 20000 + i * 500, answer: 'ABCD'[i % 4], correct: i % 3 !== 0 }));
  assert.deepEqual(detectAnomalies(normal), []);
});

await test('intégrité : analyse d’une tentative réelle (attempts / attempt_answers)', async () => {
  await db.runAsync("INSERT INTO topics (id, subject_id, name_i18n) VALUES ('t_x', 's_mathematiques', '{\"fr\":\"x\"}')");
  await db.runAsync("INSERT INTO attempts (id, user_id, kind, started_at, status) VALUES ('att1', 'u1', 'practice', 1, 'submitted')");
  for (let i = 0; i < 10; i += 1) {
    await db.runAsync("INSERT INTO questions (id, topic_id, statement_i18n) VALUES (?, 't_x', '{\"fr\":\"q\"}')", [`q${i}`]);
    await db.runAsync('INSERT INTO attempt_answers (id, attempt_id, question_id, answer, is_correct, time_ms, answered_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [`aa${i}`, 'att1', `q${i}`, 'B', 1, 800, i]);
  }
  const found = await repo.scanAttempt(db, 'att1');
  assert.ok(found.some((a) => a.code === 'too_fast'));
  assert.ok((await repo.listIntegrityEvents(db)).some((e) => e.ref === 'att1'));
});

await test('vérification d’annonce : hôte officiel, sous-domaine, imitation, raccourcisseur', async () => {
  const domains = await repo.officialDomains(db);
  assert.ok(domains.includes('capesa.ensai.fr') && domains.includes('careers.un.org/ypp'));
  assert.equal(checkLink('https://capesa.ensai.fr/concours', domains).verdict, 'official');
  assert.equal(checkLink('https://www.ena.sn/avis', domains).verdict, 'official');
  assert.equal(checkLink('https://careers.un.org/ypp/x', domains).verdict, 'official');
  const fake = checkLink('http://ena.sn.concours-gratuit.xyz/avis', domains);
  assert.equal(fake.verdict, 'unknown');
  assert.ok(fake.warnings.includes('lookalike') && fake.warnings.includes('not_https'));
  assert.ok(checkLink('https://bit.ly/abc', domains).warnings.includes('shortener'));
  assert.ok(checkLink('https://192.168.1.1/x', domains).warnings.includes('ip_address'));
  assert.deepEqual(checkLink('pas un lien', domains).warnings, ['invalid']);
  const alerts = await repo.loadAlerts(db, 'fr');
  assert.equal(alerts[0].id, 'al_no_intermediary');
  assert.equal(alerts[0].verified, false);
});

await test('sources officielles : rattachées par pays et par concours', async () => {
  const s = await repo.loadSheet2(db, 'e_CM_ENAM', 'fr', TODAY);
  assert.ok(s.sources.some((x) => x.domain === 'minesup.gov.cm'));
  const i = await repo.loadSheet2(db, 'e_INT_ISE-ECO', 'fr', TODAY);
  assert.ok(i.sources.some((x) => x.domain === 'capesa.ensai.fr'));
  assert.equal(i.officialSite, 'https://capesa.ensai.fr');
  const fam = await repo.loadMatrix(db, 'fr');
  assert.equal(fam.families.length, 11);
  assert.equal(fam.rows.length, 15);
  assert.equal((await repo.loadBases(db, 'fr')).length, 8);
  assert.equal((await repo.loadFamilies(db, 'fr'))[0].code, 'F1');
});

await test('l’existant n’est pas cassé : liste du catalogue pays et ENSPD renvoyant vers la fiche groupée', async () => {
  const { listCatalogCountries, listCatalogExams, loadExamSheet } = await import('../features/catalog/repository.ts');
  const countries = await listCatalogCountries(db, 'fr');
  assert.ok(!countries.some((c) => c.id === 'c_INT'));
  const cm = await listCatalogExams(db, 'c_CM', 'fr');
  assert.equal(cm.length, 15);
  const sheet = await loadExamSheet(db, 'e_INT_ISE-ECO', 'fr');
  assert.equal(sheet.papers.length, 5);
  const enspd = await repo.loadSheet2(db, 'e_CM_ENSPD', 'fr', TODAY);
  assert.equal(enspd.seeAlso.id, 'e_CM_POLY');
});

console.log(`${n} tests du lot b1 réussis`);
