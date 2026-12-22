import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';

const post = (id, body, extra = {}) => ({ id, kind: 'post', body, ...extra });
const feed = async (s, token) => (await s.api('GET', '/v1/community/feed', undefined, token)).body.posts;

test('modération automatique : coordonnées et liens retenus, texte propre publié, pseudonyme serveur', async () => {
  const s = await start();
  try {
    const u = await s.adult();
    const r = await s.api('POST', '/v1/community/posts', { items: [post('p1', 'Quelqu\'un a le cours sur les suites ?'), post('p2', 'Appelle-moi au +258 84 123 4567'), post('p3', 'Voir https://exemple.test/x'), post('p1', 'Quelqu\'un a le cours sur les suites ?')] }, u.token);
    assert.deepEqual(r.body.accepted, ['p1', 'p2', 'p3', 'p1']);
    const posts = await feed(s, u.token);
    assert.deepEqual(posts.map((p) => p.id), ['p1'], 'seul le message sans donnée personnelle est visible');
    assert.match(posts[0].author, /^Membre-[0-9a-f]{6}$/);
    assert.ok(!JSON.stringify(posts).includes('@'), 'jamais l\'e-mail');
    assert.equal(s.app.db.prepare("SELECT COUNT(*) n FROM posts WHERE status='pending'").get().n, 2);
    // un identifiant déjà pris par quelqu'un d'autre est rejeté
    const other = await s.adult();
    assert.deepEqual((await s.api('POST', '/v1/community/posts', { items: [post('p1', 'usurpation')] }, other.token)).body.rejected, ['p1']);
  } finally { await s.close(); }
});

test('signalements : escalade grave immédiate, 3 signalements distincts masquent, la modération humaine tranche', async () => {
  const s = await start();
  try {
    const author = await s.adult();
    const mod = await s.user(['moderator']);
    await s.api('POST', '/v1/community/posts', { items: [post('a', 'Message A'), post('b', 'Message B')] }, author.token);
    const reporters = [await s.adult(), await s.adult(), await s.adult()];
    // grave (arnaque) : masqué dès le premier signalement
    await s.api('POST', '/v1/community/reports', { items: [{ id: 'r1', kind: 'post', target: 'a', reason: 'scam' }] }, reporters[0].token);
    assert.deepEqual((await feed(s, author.token)).map((p) => p.id), ['b']);
    // simple spam : 3 personnes distinctes
    await s.api('POST', '/v1/community/reports', { items: [{ id: 'r2', kind: 'post', target: 'b', reason: 'spam' }] }, reporters[0].token);
    await s.api('POST', '/v1/community/reports', { items: [{ id: 'r3', kind: 'post', target: 'b', reason: 'spam' }] }, reporters[0].token);
    assert.equal((await feed(s, author.token)).length, 1, 'le même signaleur compte une fois');
    await s.api('POST', '/v1/community/reports', { items: [{ id: 'r4', kind: 'post', target: 'b', reason: 'spam' }] }, reporters[1].token);
    await s.api('POST', '/v1/community/reports', { items: [{ id: 'r5', kind: 'post', target: 'b', reason: 'spam' }] }, reporters[2].token);
    assert.equal((await feed(s, author.token)).length, 0);
    // file de modération : réservée aux modérateurs
    assert.equal((await s.api('GET', '/v1/admin/moderation/queue', undefined, author.token)).status, 403);
    const q = (await s.api('GET', '/v1/admin/moderation/queue', undefined, mod.token)).body;
    assert.equal(q.posts.length, 2);
    assert.ok(q.reports.some((r) => r.escalated === 1));
    assert.equal((await s.api('POST', '/v1/admin/moderation/posts/b', { decision: 'approve' }, mod.token)).body.status, 'visible');
    assert.equal((await s.api('POST', '/v1/admin/moderation/posts/a', { decision: 'reject' }, mod.token)).body.status, 'rejected');
    assert.deepEqual((await feed(s, author.token)).map((p) => p.id), ['b']);
    assert.ok(s.app.db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action='moderation.post'").get().n === 2);
  } finally { await s.close(); }
});

test('tutorat : « vérifié » décidé uniquement par le serveur ; avis seulement après une séance terminée', async () => {
  const s = await start();
  try {
    const tutor = await s.adult();
    const mod = await s.user(['moderator']);
    const learner = await s.adult();
    const ap = await s.api('POST', '/v1/tutoring/tutors/apply', { pseudonym: 'ProfMaths', subjects: ['mathematiques'], bio: 'Agrégé', verification: 'verified', rateAmount: 5, rateCurrency: 'USD' }, tutor.token);
    assert.equal(ap.body.verification, 'unverified', 'le client ne peut pas se déclarer vérifié');
    const tid = ap.body.id;
    let list = (await s.api('GET', '/v1/tutoring/tutors?subject=mathematiques', undefined, learner.token)).body.tutors;
    assert.equal(list[0].verification, 'unverified');
    assert.equal(list[0].ratingAvg, null);
    assert.equal((await s.api('POST', `/v1/admin/tutors/${tid}/verification`, { verification: 'verified' }, learner.token)).status, 403);
    // un tuteur ne se vérifie pas lui-même, même modérateur
    s.setRoles(tutor.id, ['moderator']);
    assert.equal((await s.api('POST', `/v1/admin/tutors/${tid}/verification`, { verification: 'verified' }, tutor.token)).status, 403);
    s.setRoles(tutor.id, []);
    assert.equal((await s.api('POST', `/v1/admin/tutors/${tid}/verification`, { verification: 'verified', note: 'pièces contrôlées' }, mod.token)).body.verification, 'verified');
    list = (await s.api('GET', '/v1/tutoring/tutors', undefined, learner.token)).body.tutors;
    assert.equal(list[0].verification, 'verified');
    // réservation -> avis impossible tant que la séance n'est pas terminée
    const start = s.clock.t + 3600000;
    assert.deepEqual((await s.api('POST', '/v1/tutoring/bookings', { items: [{ id: 'bk1', tutor: tid, subject: 'mathematiques', startAt: start, durationMin: 60, trial: true }] }, learner.token)).body.accepted, ['bk1']);
    const rv = { items: [{ id: 'rv1', tutor: tid, booking: 'bk1', rating: 5, comment: 'Super' }] };
    assert.deepEqual((await s.api('POST', '/v1/tutoring/reviews', rv, learner.token)).body.rejected, ['rv1']);
    assert.equal((await s.api('POST', '/v1/tutoring/bookings/bk1/status', { status: 'completed' }, learner.token)).status, 403, 'l\'élève ne déclare pas la séance terminée');
    assert.equal((await s.api('POST', '/v1/tutoring/bookings/bk1/status', { status: 'confirmed' }, tutor.token)).status, 200);
    assert.equal((await s.api('POST', '/v1/tutoring/bookings/bk1/status', { status: 'completed' }, tutor.token)).status, 409, 'pas avant l\'heure');
    s.clock.t = start + 7200000;
    const tutorToken = await s.refresh(tutor);
    const learnerToken = await s.refresh(learner);
    assert.equal((await s.api('POST', '/v1/tutoring/bookings/bk1/status', { status: 'completed' }, tutorToken)).status, 200);
    assert.deepEqual((await s.api('POST', '/v1/tutoring/reviews', rv, learnerToken)).body.accepted, ['rv1']);
    assert.deepEqual((await s.api('POST', '/v1/tutoring/reviews', { items: [{ ...rv.items[0], id: 'rv2' }] }, learnerToken)).body.rejected, ['rv2'], 'un seul avis par séance');
    assert.equal((await s.api('GET', '/v1/tutoring/tutors', undefined, learnerToken)).body.tutors[0].ratingAvg, 5);
  } finally { await s.close(); }
});

test('mineurs : âge requis, consentement parental vérifié par OTP au parent, retrait de l\'accord', async () => {
  const s = await start();
  try {
    const year = new Date(s.clock.t).getUTCFullYear();
    const kid = await s.user();
    // âge inconnu : protection par défaut
    assert.equal((await s.api('POST', '/v1/community/posts', { items: [post('k1', 'Salut')] }, kid.token)).body.error, 'age_required');
    assert.equal((await s.api('PUT', '/v1/me', { birthYear: year - 13 }, kid.token)).body.isMinor, true);
    assert.equal((await s.api('PUT', '/v1/me', { birthYear: year - 30 }, kid.token)).status, 403, 'impossible de se « rajeunir » ou « vieillir » après coup');
    assert.equal((await s.api('GET', '/v1/me', undefined, kid.token)).body.isMinor, true);
    const attempts = [
      ['POST', '/v1/community/posts', { items: [post('k1', 'Salut')] }],
      ['POST', '/v1/tutoring/messages', { items: [{ id: 'm1', tutor: 't', body: 'Bonjour' }] }],
      ['POST', '/v1/tutoring/bookings', { items: [{ id: 'b1', tutor: 't', startAt: s.clock.t + 1e6, durationMin: 60 }] }],
      ['POST', '/v1/school/join', { code: 'ABCDEF' }],
      ['PUT', '/v1/consents/usage_analytics', { granted: true }],
    ];
    for (const [m, p, b] of attempts) assert.equal((await s.api(m, p, b, kid.token)).body.error, 'guardian_consent_required', p);
    assert.equal((await s.api('POST', '/v1/analytics/events', { anonId: 'anon_abcdefgh', events: [] }, kid.token, { 'X-Consent': 'usage_analytics' })).body.error, 'guardian_consent_required');
    // l'enfant ne peut pas se donner son propre accord
    assert.equal((await s.api('POST', '/v1/identity/guardian/request', { contact: kid.email ?? s.app.db.prepare('SELECT email FROM users WHERE id=?').get(kid.id).email, kind: 'email', guardianName: 'Moi', childLabel: 'x' }, kid.token)).status, 400);
    // accord parental : code envoyé au PARENT
    const parent = 'parent@example.test';
    const rq = await s.api('POST', '/v1/identity/guardian/request', { contact: parent, kind: 'email', guardianName: 'Parent Exemple', childLabel: 'Enfant' }, kid.token);
    assert.equal(rq.status, 200);
    const code = s.app.providers.otp.last(parent).code;
    assert.equal((await s.api('POST', '/v1/identity/guardian/verify', { requestId: rq.body.requestId, code: code === '000000' ? '111111' : '000000' }, kid.token)).body.verified, false);
    assert.equal((await s.api('GET', '/v1/me', undefined, kid.token)).body.guardianVerified, false);
    assert.equal((await s.api('POST', '/v1/identity/guardian/verify', { requestId: rq.body.requestId, code }, kid.token)).body.verified, true);
    assert.equal((await s.api('GET', '/v1/me', undefined, kid.token)).body.guardianVerified, true);
    assert.deepEqual((await s.api('POST', '/v1/community/posts', { items: [post('k1', 'Salut')] }, kid.token)).body.accepted, ['k1']);
    // un mineur n'est jamais mentor ni tuteur
    assert.deepEqual((await s.api('POST', '/v1/tutoring/mentorships', { items: [{ id: 'ms1', role: 'mentor', exam: 'ise' }] }, kid.token)).body.rejected, ['ms1']);
    assert.equal((await s.api('POST', '/v1/tutoring/tutors/apply', { pseudonym: 'Kid', subjects: ['maths'] }, kid.token)).body.error, 'adult_required');
    // le parent (connecté) voit l'enfant lié et peut retirer l'accord
    const p = await s.login(parent);
    const kids = (await s.api('GET', '/v1/parents/children', undefined, p.token)).body.children;
    assert.equal(kids.length, 1);
    assert.equal((await s.api('POST', `/v1/parents/children/${kids[0].linkId}/revoke`, {}, p.token)).status, 204);
    assert.equal((await s.api('GET', '/v1/me', undefined, kid.token)).body.guardianVerified, false);
    assert.equal((await s.api('POST', '/v1/community/posts', { items: [post('k2', 'Encore')] }, kid.token)).body.error, 'guardian_consent_required');
    // un autre parent ne voit rien
    const stranger = await s.adult();
    assert.equal((await s.api('POST', `/v1/parents/children/${kids[0].linkId}/revoke`, {}, stranger.token)).status, 404);
  } finally { await s.close(); }
});

test('école : classes par adultes, code serveur, agrégats réels (null sans données)', async () => {
  const s = await start();
  try {
    const teacher = await s.adult();
    const student = await s.adult();
    const kid = await s.user();
    assert.equal((await s.api('POST', '/v1/school/classes', { items: [{ id: 'c1', name: 'Terminale', code: 'MONCODE' }] }, kid.token)).body.error, 'age_required');
    const c = await s.api('POST', '/v1/school/classes', { items: [{ id: 'c1', name: 'Terminale C', level: 'T', code: 'MONCODE' }] }, teacher.token);
    const code = c.body.codes.c1;
    assert.notEqual(code, 'MONCODE', 'le serveur remplace le code proposé');
    assert.equal((await s.api('POST', '/v1/school/join', { code: 'ZZZZZZ' }, student.token)).body.status, 'unknown_code');
    assert.equal((await s.api('POST', '/v1/school/join', { code }, student.token)).body.status, 'joined');
    assert.equal((await s.api('POST', '/v1/school/assignments', { items: [{ id: 'as1', classId: 'c1', title: 'Exercices', kind: 'exercise' }] }, student.token)).status, 403);
    await s.api('POST', '/v1/school/assignments', { items: [{ id: 'as1', classId: 'c1', title: 'Exercices', kind: 'exercise' }] }, teacher.token);
    let agg = (await s.api('GET', '/v1/school/classes/c1/aggregates', undefined, teacher.token)).body.stats;
    assert.equal(agg[1].avgPercent, null);
    assert.equal(agg[1].memberCount, 1);
    await s.api('POST', '/v1/school/assignments/as1/progress', { percent: 100 }, student.token);
    agg = (await s.api('GET', '/v1/school/classes/c1/aggregates', undefined, teacher.token)).body.stats;
    assert.equal(agg[1].avgPercent, 100);
    assert.equal(agg[1].doneCount, 1);
    assert.equal((await s.api('GET', '/v1/school/classes/c1/aggregates', undefined, student.token)).status, 403);
  } finally { await s.close(); }
});
