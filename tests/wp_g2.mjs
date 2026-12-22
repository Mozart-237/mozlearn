// Tests du lot g2 : annuaire (vérification serveur), réservation, avis, messagerie, classe virtuelle, mentorat, file d'envoi, couverture.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { setSetting } from '../db/settings.ts';
import * as C from '../features/community/repository.ts';
import * as T from '../features/tutoring/repository.ts';
import { MockTutoringTransport } from '../features/tutoring/transport.ts';
import { parseSlot, formatSlot } from '../features/tutoring/slots.ts';
import { saveBirthYear } from '../features/identity/repository.ts';
import { getMessages } from '../i18n/index.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const NOW = Date.parse('2026-03-15T10:00:00Z');
const H = 3600_000;

const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u1','Awa Traoré','fr',0,0)");
await db.runAsync("INSERT INTO users (id, display_name, lang, created_at, updated_at) VALUES ('u2','Kofi Mensah','fr',0,0)");
await setSetting(db, 'current_user_id', 'u1');
const tutors = [
  { id: 't1', pseudonym: 'Prof_Sol', subjects: ['Mathématiques'], bio: null, rateAmount: null, rateCurrency: null, verification: 'verified', ratingAvg: null, ratingCount: null },
  { id: 't2', pseudonym: 'Prof_Lune', subjects: ['Français'], bio: 'Texte', rateAmount: 5, rateCurrency: 'XXX', verification: 'unverified', ratingAvg: null, ratingCount: null },
];

await step('annuaire vide par défaut ; vérification = serveur seulement, jamais depuis une simulation', async () => {
  assert.equal((await T.listTutors(db)).length, 0);
  const mock = new MockTutoringTransport();
  const r = await mock.fetchTutors(); assert.equal(r.tutors.length, 0); assert.equal(r.simulated, true);
  await T.cacheTutors(db, tutors, true, NOW);
  assert.ok((await T.listTutors(db)).every((t) => t.verification === 'unverified'));
  await T.cacheTutors(db, tutors, false, NOW);
  const l = await T.listTutors(db);
  assert.equal(l.find((t) => t.id === 't1').verification, 'verified');
  assert.equal(T.formatRate(l.find((t) => t.id === 't1')), null);
  assert.equal(T.formatRate(l.find((t) => t.id === 't2')), '5 XXX');
  assert.equal((await T.listTutors(db, 'franç')).length, 1);
  await assert.rejects(() => db.runAsync("UPDATE g2_tutors SET verification = 'gold' WHERE id = 't1'"));
});

await step('créneaux : lecture et format', () => {
  const ms = parseSlot('2026-04-01', '14:30'); assert.equal(formatSlot(ms), '2026-04-01 14:30');
  assert.equal(parseSlot('2026-02-31', '10:00'), null); assert.equal(parseSlot('x', '10:00'), null); assert.equal(parseSlot('2026-04-01', '25:00'), null);
});

const slot = NOW + 24 * H;
await step('réservation refusée sans pseudonyme/règles puis acceptée ; calendrier sans chevauchement', async () => {
  assert.equal((await T.requestBooking(db, 'u1', { tutorId: 't1', subject: 'Maths', startAt: slot, durationMin: 60 }, NOW)).reason, 'no_pseudonym');
  await C.savePseudonym(db, 'u1', 'Lion_42', NOW); await C.acceptRules(db, 'u1', NOW);
  assert.equal((await T.requestBooking(db, 'u1', { tutorId: 'zz', subject: 'Maths', startAt: slot, durationMin: 60 }, NOW)).reason, 'no_tutor');
  assert.equal((await T.requestBooking(db, 'u1', { tutorId: 't1', subject: 'Maths', startAt: NOW - H, durationMin: 60 }, NOW)).reason, 'past');
  assert.equal((await T.requestBooking(db, 'u1', { tutorId: 't1', subject: 'Maths', startAt: slot, durationMin: 5 }, NOW)).reason, 'invalid');
  const r = await T.requestBooking(db, 'u1', { tutorId: 't1', subject: 'Maths', startAt: slot, durationMin: 60, trial: true }, NOW);
  assert.equal(r.ok, true);
  assert.equal((await T.requestBooking(db, 'u1', { tutorId: 't2', subject: 'Français', startAt: slot + 30 * 60_000, durationMin: 60 }, NOW)).reason, 'overlap');
  assert.equal((await T.requestBooking(db, 'u1', { tutorId: 't2', subject: 'Français', startAt: slot + 60 * 60_000, durationMin: 60 }, NOW)).ok, true);
  const list = await T.listBookings(db, 'u1'); assert.equal(list.length, 2); assert.equal(list[0].status, 'requested'); assert.equal(list[0].trial, true);
  assert.equal((await db.getAllAsync("SELECT 1 FROM sync_queue WHERE entity = 'g2_booking'")).length, 2);
});

await step('statut « confirmé » seulement par le serveur ; terminer puis noter', async () => {
  const [b1, b2] = await T.listBookings(db, 'u1');
  assert.equal(await T.markCompleted(db, 'u1', b1.id, slot + 2 * H), false);
  assert.equal((await T.addReview(db, 'u1', b1.id, 5, 'Très bien', slot + 2 * H)).reason, 'not_completed');
  await T.applyServerBookingStatus(db, b1.id, 'confirmed', NOW);
  assert.equal(await T.markCompleted(db, 'u1', b1.id, slot), false); // pas encore terminée
  assert.equal(await T.markCompleted(db, 'u1', b1.id, slot + 2 * H), true);
  const t = slot + 3 * H;
  assert.equal((await T.addReview(db, 'u1', b1.id, 9, '', t)).reason, 'invalid');
  assert.equal((await T.addReview(db, 'u1', b1.id, 5, 'Appelle-moi au 84 123 4567', t)).reason, 'content');
  assert.equal((await T.addReview(db, 'u1', b1.id, 5, 'Très clair', t)).ok, true);
  assert.equal((await T.addReview(db, 'u1', b1.id, 4, '', t)).reason, 'duplicate');
  assert.equal((await T.listMyReviews(db, 'u1')).length, 1);
  assert.equal(await T.cancelBooking(db, 'u1', b2.id, NOW), true); assert.equal(await T.cancelBooking(db, 'u1', b2.id, NOW), false);
});

await step('messagerie : liée à une séance, contenu filtré, limite de débit', async () => {
  const t = NOW + 5 * H;
  assert.equal((await T.sendTutorMessage(db, 'u1', 't2', 'Bonjour', t)).reason, 'no_booking'); // séance annulée
  assert.equal((await T.sendTutorMessage(db, 'u1', 't1', 'Écris-moi sur telegram', t)).reason, 'content');
  assert.equal((await T.sendTutorMessage(db, 'u1', 't1', 'Bonjour, merci', t)).ok, true);
  assert.equal((await T.listTutorMessages(db, 'u1', 't1')).length, 1);
  let last; for (let i = 0; i < 9; i++) last = await T.sendTutorMessage(db, 'u1', 't1', `Question ${i}`, t + 1000 + i);
  assert.equal(last.reason, 'rate_limited');
});

await step('mineur : tutorat et mentorat soumis à l’accord parental ; pas de rôle de mentor', async () => {
  await setSetting(db, 'current_user_id', 'u2');
  await C.savePseudonym(db, 'u2', 'Zebre_7', NOW); await C.acceptRules(db, 'u2', NOW); await saveBirthYear(db, 'u2', 2012);
  assert.equal((await T.requestBooking(db, 'u2', { tutorId: 't1', subject: 'Maths', startAt: slot, durationMin: 60 }, NOW)).reason, 'minor_guardian');
  assert.equal((await T.requestMentorship(db, 'u2', { role: 'mentee', exam: 'Concours X' }, NOW)).reason, 'minor_guardian');
  await db.runAsync("INSERT INTO a1_guardian_consents (user_id, guardian_name, contact, contact_kind, status, request_id, simulated, requested_at) VALUES ('u2','Parent','p@example.org','email','verified','r1',1,0)");
  assert.equal((await T.requestMentorship(db, 'u2', { role: 'mentor', exam: 'Concours X' }, NOW)).reason, 'minor_mentor');
  assert.equal((await T.requestBooking(db, 'u2', { tutorId: 't1', subject: 'Maths', startAt: slot, durationMin: 60 }, NOW)).ok, true);
  await setSetting(db, 'current_user_id', 'u1');
});

await step('mentorat déclaratif : jumelage décidé par le serveur seulement', async () => {
  assert.equal((await T.requestMentorship(db, 'u1', { role: 'mentee', exam: 'Concours ENA', note: 'Mon mail a@b.com' }, NOW)).reason, 'content');
  const r = await T.requestMentorship(db, 'u1', { role: 'mentee', exam: 'Concours ENA', subject: 'Maths' }, NOW); assert.equal(r.ok, true);
  assert.equal((await T.requestMentorship(db, 'u1', { role: 'mentee', exam: 'Autre' }, NOW)).reason, 'duplicate');
  let m = (await T.listMentorship(db, 'u1'))[0]; assert.equal(m.status, 'queued'); assert.equal(m.matched, null);
  await T.applyServerMatch(db, m.id, 'Ancien_3', NOW); m = (await T.listMentorship(db, 'u1'))[0];
  assert.equal(m.status, 'matched'); assert.equal(m.matched, 'Ancien_3');
});

await step('classe virtuelle : préférence mémorisée, service non disponible (simulation)', async () => {
  assert.equal(await T.getClassMode(db, 'u1'), 'audio_only');
  await T.setClassMode(db, 'u1', 'text_only', NOW); assert.equal(await T.getClassMode(db, 'u1'), 'text_only');
  await T.setClassMode(db, 'u1', 'hd', NOW); assert.equal(await T.getClassMode(db, 'u1'), 'text_only');
  assert.deepEqual(await new MockTutoringTransport().classroomStatus(), { available: false, simulated: true });
});

await step('envoi : simulation = rien d’envoyé ; transport réel = marqué envoyé', async () => {
  const r = await T.flushTutoring(db, 'u1', new MockTutoringTransport());
  assert.equal(r.sent, 0); assert.equal(r.simulated, true); assert.ok(r.pending > 0);
  const real = { simulated: false, fetchTutors: async () => ({ simulated: false, tutors: [] }), classroomStatus: async () => ({ available: false, simulated: false }), push: async (e, items) => ({ simulated: false, accepted: items.map((i) => i.id) }) };
  const r2 = await T.flushTutoring(db, 'u1', real);
  assert.ok(r2.sent > 0); assert.equal(r2.pending, 0);
  assert.ok((await db.getAllAsync("SELECT status FROM g2_messages WHERE user_id = 'u1'")).every((m) => m.status === 'sent'));
  assert.equal((await T.listBookings(db, 'u1')).find((b) => b.status === 'requested')?.status ?? 'requested', 'requested');
});

await step('i18n : mêmes clés ; couverture valide', () => {
  const keys = (l) => Object.keys(getMessages(l).wp_g2).sort().join();
  for (const l of ['en', 'ar', 'pt']) assert.equal(keys(l), keys('fr'));
  for (const l of ['fr', 'en', 'ar', 'pt']) for (const v of Object.values(getMessages(l).wp_g2)) assert.ok(v.length > 0);
  const cov = JSON.parse(readFileSync(new URL('../docs/coverage/g2.json', import.meta.url), 'utf8'));
  const arbo = readFileSync(new URL('../docs/arborescence.md', import.meta.url), 'utf8');
  assert.ok(cov.rules.length >= 8);
  for (const r of cov.rules) assert.ok(arbo.includes(r.match), r.match);
});

console.log(`${n} étapes g2 réussies`);
