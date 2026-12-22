// Tests du lot j2 : FAQ, anonymisation, tickets en file, transport simulation, diagnostic, UTM/liens, partenaires, roadmap, couverture, i18n.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import * as S from '../features/support/logic.ts';
import * as SR from '../features/support/repository.ts';
import { MockSupportTransport } from '../features/support/transport.ts';
import * as G from '../features/growth/logic.ts';
import * as GR from '../features/growth/repository.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u1','u','fr',0,0)");
await setSetting(db, 'current_user_id', 'u1');

await step('FAQ : recherche sans accents, tous les mots', () => {
  const t = getMessages('fr').wp_j2;
  const items = S.FAQ_IDS.map((id) => ({ id, q: t[`fq${id.slice(1)}`], a: t[`fa${id.slice(1)}`] }));
  assert.equal(items.length, 8); assert.ok(items.every((i) => i.q && i.a));
  assert.ok(S.searchFaq(items, 'LANGUE').length >= 1); assert.equal(S.searchFaq(items, 'zzzz').length, 0); assert.equal(S.searchFaq(items, '').length, 8);
  assert.ok(S.searchFaq(items, 'paiement recu').length >= 1);
});
await step('anonymisation du journal', () => {
  const a = S.anonymize('user u1 a écrit a.b@ex.com tel +258 84 123 4567 token=abcdef1234567890abcdef1234567890', 'u1');
  assert.ok(!/u1|a\.b@|123 4567|abcdef12/.test(a), a); assert.ok(a.includes('[user]') && a.includes('[email]'));
});
await step('tickets : validation, file, simulation = reste en file', async () => {
  assert.equal(S.validateTicket({ category: 'x', subject: 'abc', body: '1234567890' }), 'category');
  assert.equal((await SR.createTicket(db, 'u1', { category: 'bug', subject: 'a', body: '1234567890' })).reason, 'subject');
  assert.equal((await SR.createTicket(db, 'u1', { category: 'bug', subject: 'abc', body: 'court' })).reason, 'body');
  const r = await SR.createTicket(db, 'u1', { category: 'payment', subject: 'Paiement manquant', body: 'Mon paiement ne s\'affiche pas', attachLog: true }); assert.ok(r.ok);
  const off = await SR.flushTickets(db, 'u1', new MockSupportTransport(), false); assert.equal(off.pending, 1);
  const sim = await SR.flushTickets(db, 'u1', new MockSupportTransport(), true); assert.equal(sim.sent, 0); assert.equal(sim.simulated, true);
  const l = await SR.listTickets(db, 'u1'); assert.equal(l[0].status, 'queued'); assert.equal(l[0].simulated, true);
  let got = null;
  const real = { simulated: false, async submitTicket(t) { got = t; return { simulated: false, accepted: true, ref: 'R1' }; }, async fetchStatus() { throw new Error('x'); } };
  assert.equal((await SR.flushTickets(db, 'u1', real, true)).sent, 1); assert.ok(got.id); assert.equal((await SR.listTickets(db, 'u1'))[0].status, 'sent');
  const failing = { simulated: false, async submitTicket() { throw new Error('net'); }, async fetchStatus() { throw new Error('x'); } };
  await SR.createTicket(db, 'u1', { category: 'other', subject: 'Autre', body: 'Une question longue ici' });
  assert.equal((await SR.flushTickets(db, 'u1', failing, true)).pending, 1);
});
await step('statut : simulation = inconnu, jamais opérationnel', async () => {
  const s = await new MockSupportTransport().fetchStatus(); assert.deepEqual([s.simulated, s.state, s.updatedAt], [true, 'unknown', null]);
  assert.ok(S.isServiceState('ok') && !S.isServiceState('fine'));
});
await step('journal local anonymisé, plafonné, rapport', async () => {
  for (let i = 0; i < 205; i++) await SR.logEvent(db, 'u1', 'error', 'sync', `échec u1 contact a@b.co #${i}`, 1000 + i);
  const log = await SR.recentLog(db, 'u1', 500); assert.equal(log.length, 200); assert.ok(log.every((l) => !l.message.includes('a@b.co') && !l.message.includes('u1')));
  const rep = S.bugReportText(S.diagnosticText({ appVersion: '1.0.0', platform: 'android', osVersion: '14', online: null, connection: null, dbBytes: null, lang: 'fr' }, 'NC'), log.slice(0, 2), 'u1');
  assert.ok(rep.includes('network: NC') && rep.includes('local-db: NC'));
  assert.ok((await SR.dbSizeBytes(db)) === null || (await SR.dbSizeBytes(db)) > 0);
  assert.equal(S.formatBytes(2048), '2.0 KB'); assert.equal(S.formatBytes(null), null);
  await SR.clearLog(db, 'u1'); assert.equal((await SR.recentLog(db, 'u1')).length, 0);
});
await step('contacts : vides par défaut = Non communiqué', () => {
  const c = S.parseContacts(JSON.parse(readFileSync('data/config/support_contacts.example.json', 'utf8')));
  assert.deepEqual(c, S.EMPTY_CONTACTS); assert.equal(S.parseContacts(null).email, null); assert.equal(S.parseContacts({ email: 'a@b.co' }).email, 'a@b.co');
});
await step('UTM et lien de parrainage', () => {
  assert.deepEqual(G.buildUtm({ source: 'WhatsApp Groupe', campaign: 'Rentrée 2026' }), { source: 'whatsapp_groupe', medium: 'referral', campaign: 'rentree_2026' });
  assert.equal(G.buildUtm({ source: '', campaign: 'x' }), null);
  assert.equal(G.buildShareUrl(null, 'ABC', null), null); assert.equal(G.buildShareUrl('http://x.org', 'ABC', null), null);
  assert.equal(G.buildShareUrl('https://exemple.org/app', 'AB C', { source: 'tiktok', medium: 'referral', campaign: 'c1' }), 'https://exemple.org/app?ref=AB%20C&utm_source=tiktok&utm_medium=referral&utm_campaign=c1');
  assert.equal(G.shareMessage('Salut', 'ABC', null, 'Code : {c}'), 'Salut\nCode : ABC'); assert.equal(G.shareMessage('Salut', null, null, 'Code : {c}'), 'Salut');
});
await step('campagnes locales et compteur honnête', async () => {
  assert.equal((await GR.createCampaign(db, 'u1', 'Rentrée', '', '')).ok, false);
  const c = await GR.createCampaign(db, 'u1', 'Rentrée', 'whatsapp', ''); assert.ok(c.ok);
  assert.equal(await GR.localShareCount(db, 'u1'), 0);
  await GR.logShare(db, 'u1', 'whatsapp', c.id, 'opened'); await GR.logShare(db, 'u1', 'whatsapp', c.id, 'dismissed');
  assert.equal(await GR.localShareCount(db, 'u1'), 1);
  const l = await GR.listCampaigns(db, 'u1'); assert.equal(l[0].shares, 1);
  await GR.archiveCampaign(db, 'u1', c.id, true); assert.equal((await GR.listCampaigns(db, 'u1'))[0].archived, true);
  assert.equal(await GR.getBaseUrl(db), null);
  assert.equal(await GR.loadGrowthConfig(db, { baseUrl: 'http://non-https.org' }), false);
  assert.equal(await GR.loadGrowthConfig(db, { baseUrl: 'https://ok.org' }), true); assert.equal(await GR.getBaseUrl(db), 'https://ok.org');
});
await step('partenaires : aucun par défaut, entrées invalides ignorées', () => {
  assert.deepEqual(G.parsePartners(JSON.parse(readFileSync('data/config/growth.example.json', 'utf8'))), []);
  assert.equal(G.parsePartners({ partners: [{ id: 'a', kind: 'telecom', name: 'Op' }, { id: 'b', kind: 'zzz', name: 'x' }, {}] }).length, 1);
});
await step('feuille de route : priorités valides, aucune date', () => {
  const raw = readFileSync('data/config/roadmap.json', 'utf8');
  const r = G.parseRoadmap(JSON.parse(raw)); assert.equal(r.phases.length, 5);
  assert.ok(r.phases.every((p) => ['P0', 'P1', 'P2'].includes(p.priority) && p.items.length > 0));
  assert.ok(!/\b(19|20)\d{2}\b|\b(janv|févr|mars|avril|mai|juin|juil|août|sept|oct|nov|déc)/i.test(raw.replace(/MVP/g, '')), 'date détectée');
  assert.equal(G.parseRoadmap({ phases: [{ id: 'x', priority: 'P9', title: 't', items: [] }] }).phases.length, 0);
  const tree = readFileSync('docs/arborescence.md', 'utf8');
  for (const p of r.phases) for (const i of p.items) assert.ok(tree.toLowerCase().includes(i.toLowerCase().replace("carnet d'erreurs", "carnet d'erreurs")), i);
});
await step('tables du lot : export/effacement déclarés', async () => {
  const { module_j2 } = await import('../db/modules/wp_j2.ts');
  for (const u of module_j2.userTables) await db.getAllAsync(`SELECT * FROM ${u.table} WHERE ${u.where}`, ['u1']);
  assert.equal(module_j2.userTables.length, 4);
});
await step('couverture : règles uniques, sections 13, 14 et 22 couvertes', () => {
  const rules = JSON.parse(readFileSync('docs/coverage/j2.json', 'utf8')).rules;
  const tree = readFileSync('docs/arborescence.md', 'utf8').split('\n');
  for (const r of rules) assert.equal(tree.filter((l) => l.includes(r.match)).length, 1, r.match);
  const sec = (a, b) => { const i = tree.findIndex((l) => l.startsWith(a)); const j = tree.findIndex((l) => l.startsWith(b)); return tree.slice(i + 1, j).filter((l) => l.startsWith('- ')); };
  for (const l of [...sec('## 13.', '## 14.'), ...sec('## 14.', '## 15.'), ...sec('## 22.', '## 23.')]) assert.ok(rules.some((r) => l.includes(r.match)), l);
  for (const lang of ['fr', 'en', 'ar', 'pt']) assert.ok(getMessages(lang).wp_j2.fUnreviewed && getMessages(lang).wp_j2.notComm);
});
console.log(`wp_j2 : ${n} étapes ok`);
