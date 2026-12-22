// Tests du lot g1 : filtre de contenu, pseudonymes, limites de débit, mineurs, signalement/blocage, modération locale, file d'envoi, couverture.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import { checkContent, checkPseudonym, rateCheck, canDirectMessage } from '../features/community/safety.ts';
import * as R from '../features/community/repository.ts';
import { MockCommunityTransport, flushCommunity, cacheFeed } from '../features/community/transport.ts';
import { saveBirthYear } from '../features/identity/repository.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const NOW = Date.parse('2026-03-15T10:00:00Z');
const c = getMessages('fr').wp_g1;

const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u1','Awa Traoré','fr',0,0)");
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u2','Kofi Mensah','fr',0,0)");
await setSetting(db, 'current_user_id', 'u1');

await step('filtre : insultes, coordonnées, liens, arnaques bloquants', () => {
  assert.ok(checkContent('Bonjour, quelqu’un a le cours de maths ?').ok);
  assert.ok(checkContent('Tu es un connard').hard.includes('insult'));
  assert.ok(checkContent('Appelle-moi au +258 84 123 4567').hard.includes('phone'));
  assert.ok(checkContent('mon mail: awa@gmail.com').hard.includes('email'));
  assert.ok(checkContent('va sur www.exemple.com').hard.includes('link'));
  assert.ok(checkContent('écris-moi sur WhatsApp').hard.includes('handle'));
  assert.ok(checkContent('Payer pour réussir le concours, admission garantie').hard.includes('scam'));
  assert.ok(checkContent('pay to pass the exam').hard.includes('scam'));
  assert.ok(checkContent('').hard.includes('empty'));
  assert.ok(checkContent('x'.repeat(1001)).hard.includes('long'));
  assert.ok(checkContent('Combien de questions en 2018 ?').ok);
  assert.deepEqual(checkContent('POURQUOI PERSONNE NE REPOND ICI SVP').soft, ['shouting']);
  assert.ok(checkContent('On se voit demain ?', { minor: true }).hard.includes('meet'));
  assert.ok(checkContent('On se voit demain ?').soft.includes('meet'));
});

await step('pseudonymes : jamais le nom réel', () => {
  assert.equal(checkPseudonym('Lion_42', 'Awa Traoré').ok, true);
  assert.equal(checkPseudonym('Awa Traoré', 'Awa Traoré').reason, 'real_name');
  assert.equal(checkPseudonym('traore', 'Awa Traoré').reason, 'real_name');
  assert.equal(checkPseudonym('a@b.c', null).reason, 'chars');
  assert.equal(checkPseudonym('ab', null).reason, 'length');
});

await step('limites de débit et décision de message privé', () => {
  const t0 = NOW;
  assert.equal(rateCheck('post', [t0 - 1000, t0 - 2000], t0), 0);
  assert.ok(rateCheck('post', [t0 - 1000, t0 - 2000, t0 - 3000], t0) > 0);
  assert.equal(rateCheck('post', [t0 - 61_000, t0 - 62_000, t0 - 63_000], t0), 0);
  assert.equal(canDirectMessage(false, 'none', 'unknown').allowed, true);
  assert.equal(canDirectMessage(true, 'verified', 'adult').allowed, false);
  assert.equal(canDirectMessage(true, 'verified', 'unknown').allowed, false);
  assert.equal(canDirectMessage(true, 'none', 'minor_peer').reason, 'minor_no_guardian');
  assert.equal(canDirectMessage(true, 'verified', 'minor_peer').allowed, true);
});

await step('publier exige pseudonyme et règles ; pseudo ≠ nom réel', async () => {
  assert.equal((await R.submitPost(db, 'u1', { kind: 'post', body: 'Salut' }, NOW)).reason, 'no_pseudonym');
  assert.equal((await R.savePseudonym(db, 'u1', 'Awa Traoré', NOW)).ok, false);
  assert.equal((await R.savePseudonym(db, 'u1', 'Lion_42', NOW)).ok, true);
  assert.equal((await R.submitPost(db, 'u1', { kind: 'post', body: 'Salut' }, NOW)).reason, 'no_rules');
  assert.equal(await R.acceptRules(db, 'u1', NOW), true);
  assert.equal((await R.getProfile(db, 'u1')).rulesAccepted, true);
});

let postId;
await step('publication : file d’envoi, pseudonyme seul dans la charge', async () => {
  const g = await R.joinGroup(db, 'u1', 'exam', 'Concours ENA', NOW);
  assert.equal(g.ok, true);
  assert.equal((await R.joinGroup(db, 'u1', 'exam', 'concours ena', NOW)).reason, 'exists');
  assert.equal((await R.joinGroup(db, 'u1', 'city', 'Écris-moi sur whatsapp', NOW)).reason, 'content');
  const r = await R.submitPost(db, 'u1', { kind: 'question', title: 'Programme de maths ?', body: 'Quels chapitres sont au programme ?', groupId: g.id }, NOW);
  assert.equal(r.ok, true); assert.equal(r.status, 'queued'); postId = r.id;
  const q = await db.getAllAsync("SELECT payload FROM sync_queue WHERE entity = 'g1_post'");
  assert.equal(q.length, 1);
  assert.ok(!q[0].payload.includes('Awa') && !q[0].payload.includes('Traor') && !q[0].payload.includes('u1'));
  assert.ok(q[0].payload.includes('Lion_42'));
  const bad = await R.submitPost(db, 'u1', { kind: 'post', body: 'Appelle le 84 123 4567' }, NOW + 61_000);
  assert.equal(bad.reason, 'content'); assert.ok(bad.flags.includes('phone'));
  assert.equal((await db.getAllAsync('SELECT id FROM g1_posts')).length, 1);
});

await step('limite anti-spam appliquée à la 4e publication en une minute', async () => {
  const t = NOW + 120_000;
  for (let i = 0; i < 3; i++) assert.equal((await R.submitPost(db, 'u1', { kind: 'post', body: `Message ${i}` }, t + i)).ok, true);
  const r = await R.submitPost(db, 'u1', { kind: 'post', body: 'Encore un' }, t + 10);
  assert.equal(r.reason, 'rate_limited'); assert.ok(r.waitMs > 0);
});

await step('modération locale : message « à relire », envoi ou suppression', async () => {
  const t = NOW + 10 * 60_000;
  const r = await R.submitPost(db, 'u1', { kind: 'post', body: 'POURQUOI PERSONNE NE REPOND ICI SVP' }, t);
  assert.equal(r.status, 'held');
  assert.ok(!(await R.listPosts(db, 'u1', {})).some((p) => p.id === r.id));
  const q = await R.listModQueue(db, 'u1'); assert.equal(q.length, 1);
  assert.equal(await R.resolveModItem(db, 'u1', q[0].id, 'release', t), true);
  assert.ok((await R.listPosts(db, 'u1', {})).some((p) => p.id === r.id));
  const r2 = await R.submitPost(db, 'u1', { kind: 'post', body: 'ENCORE UNE QUESTION IMPORTANTE ICI !!!!' }, t + 100_000);
  const q2 = await R.listModQueue(db, 'u1');
  await R.resolveModItem(db, 'u1', q2[0].id, 'delete', t);
  assert.equal(await R.getPost(db, 'u1', r2.id), null);
});

await step('signalement, blocage, masquage', async () => {
  await cacheFeed(db, 'u1', [
    { id: 'rp1', kind: 'post', group: null, parent: null, author: 'Renard', title: null, body: 'Bonjour à tous', at: NOW },
    { id: 'rp2', kind: 'post', group: null, parent: null, author: 'Hibou', title: null, body: 'Autre message', at: NOW + 1 },
    { id: 'rp3', kind: 'post', group: null, parent: null, author: 'Hibou', title: null, body: 'Troisième', at: NOW + 2 },
  ]);
  const ids = () => R.listPosts(db, 'u1', {}).then((l) => l.map((p) => p.id));
  assert.ok((await ids()).includes('rp1'));
  const rep = await R.reportTarget(db, 'u1', 'post', 'rp1', 'spam', 'pub', NOW + 20 * 60_000);
  assert.equal(rep.ok, true); assert.ok(!(await ids()).includes('rp1'));
  assert.equal((await db.getAllAsync("SELECT 1 FROM sync_queue WHERE entity = 'g1_report'")).length, 1);
  await R.hidePost(db, 'u1', 'rp2'); assert.ok(!(await ids()).includes('rp2'));
  await R.blockPseudonym(db, 'u1', 'Hibou'); assert.ok(!(await ids()).includes('rp3'));
  assert.equal((await R.listBlocks(db, 'u1')).length, 1);
  await R.unblockPseudonym(db, 'u1', 'Hibou'); assert.ok((await ids()).includes('rp3'));
  const t = NOW + 30 * 60_000; let last;
  for (let i = 0; i < 11; i++) last = await R.reportTarget(db, 'u1', 'pseudonym', `X${i}`, 'other', '', t + i);
  assert.equal(last.reason, 'rate_limited');
});

await step('mineurs : pas de message privé avec adultes/inconnus, accord parental entre mineurs', async () => {
  await setSetting(db, 'current_user_id', 'u2');
  await R.savePseudonym(db, 'u2', 'Zebre_7', NOW); await R.acceptRules(db, 'u2', NOW);
  await saveBirthYear(db, 'u2', 2012);
  const s = await R.safetyState(db, 'u2', NOW); assert.equal(s.minor, true);
  assert.equal((await R.sendDm(db, 'u2', 'Lion_42', 'adult', 'Salut', NOW)).reason, 'minor_dm');
  assert.equal((await R.sendDm(db, 'u2', 'Lion_42', 'unknown', 'Salut', NOW)).reason, 'minor_dm');
  assert.equal((await R.sendDm(db, 'u2', 'Panda_9', 'minor_peer', 'Salut', NOW)).reason, 'minor_guardian');
  await db.runAsync("INSERT INTO a1_guardian_consents (user_id, guardian_name, contact, contact_kind, status, request_id, simulated, requested_at) VALUES ('u2','Parent','p@example.org','email','verified','r1',1,0)");
  assert.equal((await R.sendDm(db, 'u2', 'Panda_9', 'minor_peer', 'Salut', NOW)).ok, true);
  assert.equal((await R.sendDm(db, 'u2', 'Panda_9', 'minor_peer', 'On se voit demain ?', NOW + 1)).reason, 'content');
  await setSetting(db, 'current_user_id', 'u1');
  assert.equal((await R.sendDm(db, 'u1', 'Zebre_7', 'unknown', 'Salut', NOW + 2)).ok, true);
});

await step('file d’envoi : la simulation ne marque jamais « envoyé » ; un vrai transport oui', async () => {
  const mock = new MockCommunityTransport();
  const r = await flushCommunity(db, 'u1', mock);
  assert.equal(r.sent, 0); assert.equal(r.simulated, true); assert.ok(r.pending >= 1);
  assert.equal((await R.getPost(db, 'u1', postId)).status, 'queued');
  const real = { simulated: false, pushPosts: async (items) => ({ simulated: false, accepted: items.map((i) => i.id), rejected: [] }), pushReports: async (items) => ({ simulated: false, accepted: items.map((i) => i.id), rejected: [] }), fetchFeed: async () => ({ simulated: false, posts: [] }) };
  const r2 = await flushCommunity(db, 'u1', real);
  assert.ok(r2.sent >= 1); assert.equal(r2.pending, 0);
  assert.equal((await R.getPost(db, 'u1', postId)).status, 'sent');
  const failing = { ...real, pushPosts: async () => { throw new Error('network'); } };
  await R.submitPost(db, 'u1', { kind: 'post', body: 'Nouveau' }, NOW + 3 * 3600_000);
  assert.equal((await flushCommunity(db, 'u1', failing)).pending, 1);
});

await step('i18n : mêmes clés, aucune clé vide ; hub et couverture valides', async () => {
  const keys = (l) => Object.keys(getMessages(l).wp_g1).sort().join();
  for (const l of ['en', 'ar', 'pt']) assert.equal(keys(l), keys('fr'));
  for (const l of ['fr', 'en', 'ar', 'pt']) for (const v of Object.values(getMessages(l).wp_g1)) assert.ok(v.length > 0);
  const cov = JSON.parse(readFileSync(new URL('../docs/coverage/g1.json', import.meta.url), 'utf8'));
  const arbo = readFileSync(new URL('../docs/arborescence.md', import.meta.url), 'utf8');
  assert.ok(cov.rules.length >= 6);
  for (const r of cov.rules) assert.ok(arbo.includes(r.match), r.match);
  assert.ok(c.empty.includes('Aucun message pour l’instant'));
});

console.log(`${n} étapes g1 réussies`);
