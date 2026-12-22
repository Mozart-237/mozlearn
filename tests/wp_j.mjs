// Tests du lot j : notifications locales, heures calmes, plafond, regroupement, transport bloqué, bien-être, aide sans numéro inventé, couverture, i18n.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import * as L from '../features/notify/logic.ts';
import * as R from '../features/notify/repository.ts';
import * as WL from '../features/wellbeing/logic.ts';
import * as WR from '../features/wellbeing/repository.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u1','u','fr',0,0)");
await setSetting(db, 'current_user_id', 'u1');
const at = (h, m = 0, day = 15) => new Date(2026, 2, day, h, m).getTime();

await step('heures calmes à cheval sur minuit', () => {
  const s = { quietEnabled: true, quietStart: 22, quietEnd: 7 };
  assert.ok(L.isQuiet(23, s)); assert.ok(L.isQuiet(3, s)); assert.ok(!L.isQuiet(12, s)); assert.ok(!L.isQuiet(7, s));
  assert.ok(!L.isQuiet(23, { ...s, quietEnabled: false }));
});
await step('décision : désactivée, calme, plafond', () => {
  const s = { ...L.DEFAULT_SETTINGS, dailyCap: 2 };
  assert.equal(L.decide('study', L.DEFAULT_ENABLED, s, 12, 0), 'send');
  assert.equal(L.decide('motivation', L.DEFAULT_ENABLED, s, 12, 0), 'off');
  assert.equal(L.decide('study', L.DEFAULT_ENABLED, s, 23, 0), 'quiet');
  assert.equal(L.decide('study', L.DEFAULT_ENABLED, s, 12, 2), 'cap');
});
await step('rappels locaux : étude et série, idempotents', async () => {
  await db.runAsync("INSERT INTO reminders (id,user_id,kind,hour,minute,days_mask,enabled) VALUES ('r1','u1','study',9,0,127,1),('r2','u1','streak',18,0,127,1)");
  await db.runAsync("INSERT INTO user_streaks (user_id,current,best,last_day) VALUES ('u1',4,4,'2026-03-14')");
  assert.equal(await R.generateLocal(db, 'u1', at(8)), 0);
  assert.equal(await R.generateLocal(db, 'u1', at(10)), 1);
  assert.equal(await R.generateLocal(db, 'u1', at(19)), 1);
  assert.equal(await R.generateLocal(db, 'u1', at(19, 30)), 0);
  const rows = await R.listNotifications(db, 'u1');
  assert.equal(rows.length, 2); assert.equal(await R.unreadCount(db, 'u1'), 2);
  assert.ok(JSON.parse(rows.find((r) => r.kind === 'streak').data).current === 4);
});
await step('pas de rappel de série sans série réelle ni si déjà prolongée', async () => {
  const day = (d) => at(19, 0, d);
  await db.runAsync("UPDATE user_streaks SET last_day='2026-03-16', current=4");
  const b16 = (await R.listNotifications(db, 'u1')).filter((r) => r.kind === 'streak').length;
  await R.generateLocal(db, 'u1', day(16));
  assert.equal((await R.listNotifications(db, 'u1')).filter((r) => r.kind === 'streak').length, b16);
  await db.runAsync("UPDATE user_streaks SET current=0, last_day=NULL");
  const before = (await R.listNotifications(db, 'u1')).filter((r) => r.kind === 'streak').length;
  await R.generateLocal(db, 'u1', day(20));
  assert.equal((await R.listNotifications(db, 'u1')).filter((r) => r.kind === 'streak').length, before);
});
await step('plafond quotidien et préférences respectés', async () => {
  const d2 = await createTestDb();
  await d2.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u','u','fr',0,0)");
  await d2.runAsync("INSERT INTO reminders (id,user_id,kind,hour,minute,days_mask,enabled) VALUES ('a','u','study',1,0,127,1),('b','u','streak',1,0,127,1)");
  await d2.runAsync("INSERT INTO user_streaks (user_id,current,best,last_day) VALUES ('u',3,3,'2026-03-14')");
  await R.saveSettings(d2, 'u', { quietEnabled: false, quietStart: 22, quietEnd: 7, dailyCap: 1 });
  assert.equal(await R.generateLocal(d2, 'u', at(12)), 1);
  await R.saveSettings(d2, 'u', { quietEnabled: false, quietStart: 22, quietEnd: 7, dailyCap: 10 });
  await R.setPref(d2, 'u', 'streak', false);
  assert.equal(await R.generateLocal(d2, 'u', at(12)), 0);
  assert.equal(L.clampCap(999), L.MAX_CAP); assert.equal(L.clampCap(0), 1);
});
await step('lues/non lues, regroupement, suppression', async () => {
  const groups = L.groupNotifications(await R.listNotifications(db, 'u1'));
  assert.ok(groups.length >= 2 && groups.every((g) => g.items.length >= 1));
  const rows = await R.listNotifications(db, 'u1');
  await R.markRead(db, 'u1', [rows[0].id]); assert.equal(await R.unreadCount(db, 'u1'), rows.length - 1);
  assert.ok((await R.markAllRead(db, 'u1')) >= 0); assert.equal(await R.unreadCount(db, 'u1'), 0);
  await R.deleteNotification(db, 'u1', rows[0].id); assert.equal((await R.listNotifications(db, 'u1')).length, rows.length - 1);
  assert.equal(L.categoryOf('exam_deadline'), 'exam'); assert.equal(L.categoryOf('inconnu'), 'system');
});
await step('transport système : indisponible, bloqué, simulation', async () => {
  for (const ch of L.allChannels()) {
    assert.equal(ch.blocked, true); assert.equal(ch.available, false);
    const r = await ch.send({ id: 'x', title: '', body: '', category: 'system' });
    assert.deepEqual([r.delivered, r.blocked, r.simulated], [false, true, true]);
  }
  await R.logBlockedPush(db, 'u1', 'push', null);
  assert.equal((await db.getFirstAsync('SELECT blocked FROM j_push_log')).blocked, 1);
});
await step('honnêteté : fausse urgence et faux compteurs refusés', () => {
  assert.ok(!L.isHonestCopy('Dernière chance !')); assert.ok(!L.isHonestCopy('120 personnes révisent maintenant')); assert.ok(L.isHonestCopy('Votre série est de 4 jours'));
  const t = getMessages('fr').wp_j;
  for (const k of ['tStudy', 'bStudy', 'bStreak', 'bMotivation', 'pHonest']) assert.ok(L.isHonestCopy(t[k]), k);
});
await step('respiration : phases et cycles', () => {
  assert.deepEqual(WL.breathPhase('calm', 0), { phase: 'inhale', left: 4 });
  assert.equal(WL.breathPhase('calm', 4).phase, 'exhale'); assert.equal(WL.breathPhase('calm', 10).phase, 'inhale');
  assert.deepEqual(['inhale', 'hold', 'exhale', 'hold'], [0, 4, 8, 12].map((s) => WL.breathPhase('box', s).phase));
});
await step('humeur, sommeil, limites, validations', async () => {
  assert.equal(await WR.addMood(db, 'u1', 9, null, ''), false);
  for (const m of [2, 2, 1]) await WR.addMood(db, 'u1', m, 3, ' note ', Date.now() + m);
  const s = await WR.moodSummary(db, 'u1'); assert.equal(s.count, 3); assert.equal(s.lowStreak, true);
  assert.equal(await WR.logSleep(db, 'u1', 30), false);
  for (const d of [1, 2, 3]) await WR.logSleep(db, 'u1', 5, Date.now() - d * 86400000);
  const sl = await WR.sleepSummary(db, 'u1'); assert.equal(sl.nights, 3); assert.equal(sl.avgHours, 5);
  await WR.setLimits(db, 'u1', 60, 2); assert.deepEqual(await WR.getLimits(db, 'u1'), { dailyLimitMin: 60, breakEveryMin: 10 });
});
await step('alertes uniquement à partir des données de la personne', async () => {
  assert.deepEqual(WL.wellbeingAlerts({ studyMinutes7d: 0, goalMinutes7d: null, lateSessions7d: 0, studyMinutesToday: 0, dailyLimitMin: null }, { avgHours: null, nights: 0 }), []);
  const a = WL.wellbeingAlerts({ studyMinutes7d: 900, goalMinutes7d: 420, lateSessions7d: 3, studyMinutesToday: 90, dailyLimitMin: 60 }, { avgHours: 5, nights: 3 });
  assert.deepEqual(a.sort(), ['late_nights', 'overload', 'screen_limit', 'short_sleep']);
  const load = await WR.loadLoad(db, 'u1'); assert.equal(load.studyMinutes7d, 0); assert.equal(load.goalMinutes7d, null);
});
await step('repérage : jamais de diagnostic, niveaux', async () => {
  assert.equal(WL.screenLevel({}).level, 'none'); assert.equal(WL.screenLevel({ alone: true }).level, 'watch');
  assert.equal(WL.screenLevel({ selfHarm: true }).level, 'support'); assert.equal(WL.screenLevel({ alone: true, hopeless: true, noInterest: true }).level, 'support');
  assert.equal((await WR.saveScreening(db, 'u1', { alone: true })).level, 'watch');
});
await step('aide : aucune ressource par défaut, aucun numéro inventé', async () => {
  assert.deepEqual(await WR.listHelp(db, 'u1', 'ci'), []);
  assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS c FROM j_help_resources')).c, 0);
  const cfg = JSON.parse(readFileSync('data/config/help_resources.example.json', 'utf8'));
  assert.deepEqual(WL.parseHelpResources(cfg), []);
  assert.equal(WL.parseHelpResources({ resources: [{ id: 'x', label: 'Service', contact: '123' }, { id: 'y' }] }).length, 1);
  assert.equal(await WR.addTrustedContact(db, 'u1', ' ', ''), false);
  await WR.addTrustedContact(db, 'u1', 'Tante', '');
  const l = await WR.listHelp(db, 'u1', null); assert.equal(l.length, 1); assert.equal(l[0].verified, false);
  for (const lang of ['fr', 'en', 'ar', 'pt']) { const t = getMessages(lang).wp_j; assert.ok(t.hNone.length > 10); assert.ok(!/\d{3,}/.test(t.hNone + t.hEmptyBody + t.sDanger)); }
});
await step('export/effacement : tables du lot déclarées', async () => {
  const { module_j } = await import('../db/modules/wp_j.ts');
  for (const u of module_j.userTables) await db.getAllAsync(`SELECT * FROM ${u.table} WHERE ${u.where}`, ['u1']);
  assert.ok(module_j.userTables.length >= 9);
});
await step('couverture : une ligne unique par règle, sections 12 et 15 couvertes', () => {
  const rules = JSON.parse(readFileSync('docs/coverage/j.json', 'utf8')).rules;
  const tree = readFileSync('docs/arborescence.md', 'utf8').split('\n');
  for (const r of rules) assert.equal(tree.filter((l) => l.includes(r.match)).length, 1, r.match);
  const sec = (a, b) => { const i = tree.findIndex((l) => l.startsWith(a)); const j = tree.findIndex((l) => l.startsWith(b)); return tree.slice(i + 1, j).filter((l) => l.startsWith('- ')); };
  for (const l of [...sec('## 12.', '## 13.'), ...sec('## 15.', '## 16.')]) assert.ok(rules.some((r) => l.includes(r.match)), l);
});
console.log(`wp_j : ${n} étapes ok`);
