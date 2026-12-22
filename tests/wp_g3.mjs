// Tests du lot g3 : lien parent-enfant, partage minimal, temps d'écran, école (agrégats, CSV), écosystème, couverture, i18n.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import { saveBirthYear } from '../features/identity/repository.ts';
import * as L from '../features/guardian/logic.ts';
import * as G from '../features/guardian/repository.ts';
import * as S from '../features/school/repository.ts';
import * as SL from '../features/school/logic.ts';
import { MockSchoolTransport } from '../features/school/transport.ts';
import * as E from '../features/ecosystem/repository.ts';
import * as EL from '../features/ecosystem/logic.ts';
import { MockEcosystemTransport } from '../features/ecosystem/transport.ts';
import { validatePack } from '../features/study/pack.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const NOW = Date.parse('2026-03-15T10:00:00Z');
const DAY = 86400000;

const db = await createTestDb();
for (const [id, y] of [['kid', 2012], ['adult', 1995]]) {
  await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES (?, ?, 'fr', 0, 0)", [id, id]);
  await saveBirthYear(db, id, y);
}
await setSetting(db, 'current_user_id', 'kid');

await step('logique : codes, heures de repos, règles, rapport minimal', () => {
  const c = L.generateInviteCode(() => 0.5); assert.equal(c.length, 8); assert.ok(L.isValidCode(c)); assert.ok(!L.isValidCode('ABC')); assert.ok(!L.isValidCode('0000OOOO'));
  assert.equal(L.normalizeCode('ab-cd 2345'), 'ABCD2345');
  const r = { ...L.EMPTY_RULES, quietStartMin: 22 * 60, quietEndMin: 6 * 60, dailyLimitMin: 60 };
  assert.ok(L.validateRules(r)); assert.ok(L.inQuietHours(23 * 60, r)); assert.ok(L.inQuietHours(2 * 60, r)); assert.ok(!L.inQuietHours(12 * 60, r));
  assert.ok(!L.validateRules({ ...L.EMPTY_RULES, quietStartMin: 60 })); assert.ok(!L.validateRules({ ...L.EMPTY_RULES, dailyLimitMin: 5 }));
  assert.equal(L.screenState(50, 12 * 60, r).state, 'near'); assert.equal(L.screenState(60, 12 * 60, r).state, 'limit'); assert.equal(L.screenState(0, 23 * 60, r).state, 'quiet'); assert.equal(L.screenState(5, 0, L.EMPTY_RULES).state, 'free');
  assert.ok(L.isLooser(r, { ...r, dailyLimitMin: 120 })); assert.ok(L.isLooser(r, { ...r, dailyLimitMin: null })); assert.ok(!L.isLooser(r, { ...r, dailyLimitMin: 30 }));
  assert.equal(L.parseHm('07:30'), 450); assert.equal(L.parseHm('25:00'), null);
  const d = { answered: 10, correct: 7, lessonsDone: 2, cardsReviewed: 5, activeDays: 3, studyMin: 90 };
  assert.deepEqual(L.shapeReport(d, new Set()), {}); assert.deepEqual(Object.keys(L.shapeReport(d, new Set(['time']))), ['time']); assert.equal(L.shapeReport(d, new Set(['progress'])).progress.accuracyPct, 70);
});

let link;
await step('lien : invitation par l’enfant (accord obligatoire), activation par le parent, accord « déclaré »', async () => {
  assert.equal((await G.createInvite(db, 'kid', false, NOW)).reason, 'invalid');
  const r = await G.createInvite(db, 'kid', true, NOW); assert.ok(r.ok); assert.equal(r.link.minor, true); assert.equal(r.link.status, 'invited');
  assert.equal((await G.acceptInvite(db, 'BADCDDE2', 'Maman', NOW)).reason, 'not_found');
  assert.equal((await G.acceptInvite(db, 'abc', 'Maman', NOW)).reason, 'invalid_code');
  assert.equal((await G.acceptInvite(db, r.link.code, 'Maman', NOW + 8 * DAY)).reason, 'expired');
  const a = await G.acceptInvite(db, r.link.code, 'Maman', NOW + 1000); assert.ok(a.ok);
  assert.equal(a.link.status, 'active'); assert.equal(a.link.guardianSource, 'declared'); link = a.link;
  assert.equal((await G.acceptInvite(db, r.link.code, 'Papa', NOW)).reason, 'not_found');
});

await step('partage : tout désactivé par défaut ; rapport minimal ; vue enfant identique', async () => {
  assert.deepEqual(Object.values(await G.getShares(db, link.id)), [false, false, false, false]);
  assert.equal((await G.buildWeeklyReport(db, link.id, NOW)).reason, 'not_shared');
  await db.runAsync("INSERT INTO attempts (id, user_id, kind, started_at, status, duration_sec, updated_at) VALUES ('a1','kid','practice',?,'submitted',1200,0)", [NOW - DAY]);
  assert.ok((await G.setShare(db, link.id, 'weekly_report', true, NOW)).ok);
  let r = await G.buildWeeklyReport(db, link.id, NOW); assert.ok(r.ok); assert.deepEqual(r.report.shared, {});
  await G.setShare(db, link.id, 'time', true, NOW);
  r = await G.childView(db, link.id, NOW); assert.equal(r.report.shared.time.studyMin, 20); assert.equal(r.report.shared.progress, undefined);
  await G.setShare(db, link.id, 'weekly_report', false, NOW);
  assert.equal((await G.buildWeeklyReport(db, link.id, NOW)).reason, 'not_shared');
  const log = await G.listAudit(db, 'kid', 'guardian'); assert.ok(log.some((a) => a.action === 'share_on:time') && log.some((a) => a.action === 'share_off:weekly_report') && log.some((a) => a.action === 'report_built'));
  assert.ok((await db.getAllAsync("SELECT 1 FROM sync_queue WHERE entity = 'g3_share'")).length >= 3);
});

await step('temps d’écran : mineur ne peut pas assouplir la règle du parent ; parent sans pouvoir sur un majeur', async () => {
  const strict = { dailyLimitMin: 60, quietStartMin: 22 * 60, quietEndMin: 6 * 60, inactivityDays: 3 };
  assert.equal((await G.setRules(db, 'kid', { ...strict, dailyLimitMin: 5 }, 'child', NOW)).reason, 'invalid');
  assert.ok((await G.setRules(db, 'kid', strict, 'guardian', NOW)).ok);
  assert.equal((await G.setRules(db, 'kid', { ...strict, dailyLimitMin: 120 }, 'child', NOW)).reason, 'guardian_locked');
  assert.ok((await G.setRules(db, 'kid', { ...strict, dailyLimitMin: 30 }, 'child', NOW)).ok);
  const st = await G.screenStatus(db, 'kid', 12 * 60, NOW); assert.equal(st.usedMin, 0); assert.equal(st.state, 'ok');
  assert.equal((await G.setRules(db, 'adult', strict, 'guardian', NOW)).reason, 'not_active');
  assert.ok((await G.setRules(db, 'adult', strict, 'child', NOW)).ok);
  assert.ok((await G.setRules(db, 'adult', { ...strict, dailyLimitMin: null }, 'child', NOW)).ok);
});

await step('inactivité : alerte seulement si seuil, lien actif et catégorie partagée', async () => {
  assert.equal((await G.inactivityStatus(db, 'kid', NOW + 10 * DAY)).alert, false);
  await G.setShare(db, link.id, 'alerts', true, NOW);
  assert.equal((await G.inactivityStatus(db, 'kid', NOW)).alert, false);
  assert.equal((await G.inactivityStatus(db, 'kid', NOW + 10 * DAY)).alert, true);
});

await step('révocation : mineur impossible seul, parent possible ; partages coupés', async () => {
  assert.equal((await G.revokeLink(db, link.id, 'child', NOW)).reason, 'minor_needs_guardian');
  assert.ok((await G.revokeLink(db, link.id, 'guardian', NOW)).ok);
  assert.ok(Object.values(await G.getShares(db, link.id)).every((v) => !v));
  assert.equal((await G.setShare(db, link.id, 'time', true, NOW)).reason, 'not_active');
  const a = await G.createInvite(db, 'adult', true, NOW); const ac = await G.acceptInvite(db, a.link.code, 'Ami', NOW); assert.equal(ac.link.minor, false);
  assert.ok((await G.revokeLink(db, ac.link.id, 'child', NOW)).ok);
});

await step('école : classe, devoir, aucun faux élève, seuil d’anonymat, CSV sûr', async () => {
  assert.equal((await S.createClass(db, 'adult', { name: 'x' }, NOW)).reason, 'invalid');
  const c = await S.createClass(db, 'adult', { name: '=Maths 6e', level: '6e' }, NOW); assert.ok(c.ok);
  assert.equal((await S.addAssignment(db, 'adult', c.id, { title: 'Fractions', kind: 'exercise', dueAt: NOW - 1 }, NOW)).reason, 'past');
  const a = await S.addAssignment(db, 'adult', c.id, { title: 'Fractions', kind: 'exercise', dueAt: NOW + DAY }, NOW); assert.ok(a.ok);
  const tr = new MockSchoolTransport();
  const r = await tr.fetchAggregates(c.id); assert.equal(r.stats.length, 0);
  assert.equal(await S.cacheStats(db, c.id, [{ assignmentId: a.id, memberCount: 30, doneCount: 3, avgPercent: 50 }], true, NOW), 0);
  let sum = await S.classSummary(db, 'adult', c.id, 'Classe'); assert.ok(sum.every((x) => x.view.hidden && x.view.reason === 'no_data'));
  await S.cacheStats(db, c.id, [{ assignmentId: a.id, memberCount: 4, doneCount: 3, avgPercent: 50 }, { assignmentId: '', memberCount: 20, doneCount: 10, avgPercent: 61.4 }], false, NOW);
  sum = await S.classSummary(db, 'adult', c.id, 'Classe');
  assert.equal(sum[0].view.donePct, 50); assert.equal(sum[0].view.avgPercent, 61); assert.equal(sum[1].view.reason, 'too_small');
  const csv = await S.exportClassCsv(db, 'adult', c.id, ['T', 'D', 'M', 'F', 'A'], NOW); assert.ok(csv.includes("'=Maths 6e")); assert.ok(csv.split('\n')[2].endsWith(',,,'));
  assert.equal((await S.flushSchool(db, 'adult', tr)).sent, 0); assert.equal((await S.flushSchool(db, 'adult', tr)).simulated, true);
  const real = { simulated: false, pushClasses: async (i) => ({ simulated: false, accepted: i.map((x) => x.id) }), pushAssignments: async (i) => ({ simulated: false, accepted: i.map((x) => x.id) }), fetchAggregates: async () => ({ simulated: false, stats: [] }), joinClass: async () => ({ simulated: false, status: 'joined' }) };
  const f = await S.flushSchool(db, 'adult', real); assert.equal(f.sent, 2); assert.equal(f.pending, 0);
  assert.equal((await S.getClass(db, 'kid', c.id)), null);
  assert.equal((await S.joinClass(db, 'kid', 'zz')).reason, 'invalid_code'); assert.ok((await S.joinClass(db, 'kid', c.code, NOW)).ok);
  assert.equal((await S.joinClass(db, 'kid', c.code, NOW)).reason, 'duplicate'); assert.equal((await S.listMemberships(db, 'kid'))[0].status, 'pending');
  assert.equal(SL.aggregateView({ memberCount: 5, doneCount: 9, avgPercent: null }).donePct, 100);
});

await step('écosystème : webhooks HTTPS, SSO brouillon, caches vides, marketplace sans donnée', async () => {
  for (const bad of ['http://a.com/x', 'https://localhost/x', 'https://10.0.0.1/x', 'https://u:p@a.com/x', 'nope', 'https://192.168.1.2']) assert.ok(!EL.validateWebhookUrl(bad), bad);
  assert.ok(EL.validateWebhookUrl('https://example.org/hook'));
  assert.equal((await E.addWebhook(db, 'adult', 'http://a.com', ['pack.imported'], NOW)).reason, 'invalid_url');
  assert.equal((await E.addWebhook(db, 'adult', 'https://example.org/h', ['zzz'], NOW)).reason, 'invalid_events');
  const w = await E.addWebhook(db, 'adult', 'https://example.org/h', ['pack.imported', 'zzz'], NOW); assert.ok(w.ok);
  await E.setWebhookEnabled(db, 'adult', w.id, false, NOW); assert.equal((await E.listWebhooks(db, 'adult'))[0].enabled, false);
  await E.removeWebhook(db, 'adult', w.id, NOW); assert.equal((await E.listWebhooks(db, 'adult')).length, 0);
  assert.equal((await E.saveSso(db, 'adult', { protocol: 'oidc', issuer: 'http://x' }, NOW)).reason, 'invalid_url');
  assert.ok((await E.saveSso(db, 'adult', { protocol: 'oidc', issuer: 'https://idp.example.org' }, NOW)).ok); assert.equal((await E.listSso(db, 'adult'))[0].status, 'draft');
  const r = await E.refreshEcosystem(db, new MockEcosystemTransport()); assert.deepEqual([r.partners, r.listings, r.simulated], [0, 0, true]);
  assert.equal(await E.cachePartners(db, [{ id: 'p', name: 'X', kind: 'k', url: null }], true), 0); assert.equal((await E.listPartners(db)).length, 0);
  assert.equal((await E.listListings(db)).length, 0);
  assert.equal(EL.INTEGRATIONS.length, 3);
});

await step('packs : export valide au format mozlearn-pack (non relu) puis import', async () => {
  assert.equal((await E.exportPack(db, 'nope', 'fr', 1, NOW)).reason, 'empty');
  const subj = await db.getFirstAsync('SELECT t.subject_id s FROM flashcards f JOIN topics t ON t.id = f.topic_id LIMIT 1') ?? await db.getFirstAsync('SELECT subject_id s FROM topics LIMIT 1');
  assert.ok(subj, 'matière de test absente');
  if (subj) {
    const r = await E.exportPack(db, subj.s, 'fr', 1, NOW); assert.ok(r.ok); assert.equal(r.pack.reviewed, 0);
    const v = validatePack(r.pack); assert.ok(v.ok, JSON.stringify(v.errors));
    assert.ok(E.checkPackText(JSON.stringify(r.pack)).ok);
  }
  assert.equal(E.checkPackText('{pas json').ok, false);
  assert.equal((await E.importPackText(db, 'adult', '{"format":"x"}', NOW)).ok, false);
});

await step('i18n : mêmes clés ; couverture valide ; effacement RGPD', async () => {
  const keys = (l) => Object.keys(getMessages(l).wp_g3).sort().join();
  for (const l of ['en', 'ar', 'pt']) assert.equal(keys(l), keys('fr'));
  for (const l of ['fr', 'en', 'ar', 'pt']) for (const v of Object.values(getMessages(l).wp_g3)) assert.ok(v.length > 0);
  const cov = JSON.parse(readFileSync(new URL('../docs/coverage/g3.json', import.meta.url), 'utf8'));
  const arbo = readFileSync(new URL('../docs/arborescence.md', import.meta.url), 'utf8');
  assert.ok(cov.rules.length >= 8);
  for (const r of cov.rules) assert.ok(arbo.includes(r.match), r.match);
  const { MODULES } = await import('../db/modules/index.ts');
  const m = MODULES.find((x) => x.id === 'g3');
  for (const u of m.userTables) await db.getAllAsync(`SELECT * FROM ${u.table} WHERE ${u.where}`, ['kid']);
  for (const u of m.userTables) await db.runAsync(`DELETE FROM ${u.table} WHERE ${u.where}`, ['kid']);
  assert.equal((await db.getAllAsync("SELECT 1 FROM g3_links WHERE child_id = 'kid'")).length, 0);
});

console.log(`${n} étapes g3 réussies`);
