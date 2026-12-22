import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { start } from './helpers.mjs';

const lesson = (extra = {}) => ({ kind: 'lesson', title: 'Nombres complexes', lang: 'fr', subject: 'mathematiques', body: { topic: 'complexes', format: 'latex', body: '\\section{Module} Pour $z=a+ib$ : $|z|=\\sqrt{a^2+b^2}$.' }, sources: [{ title: 'Programme officiel', url: 'https://example.test/programme' }], ...extra });

async function team(s) {
  return { author: await s.user(['author']), r1: await s.user(['reviewer']), r2: await s.user(['reviewer']), pub: await s.user(['publisher']), learner: await s.user() };
}

test('workflow : rédaction -> relecture -> validation -> publication, avec garde-fous', async () => {
  const s = await start();
  try {
    const t = await team(s);
    const c = await s.api('POST', '/v1/admin/cms/items', lesson(), t.author.token);
    assert.equal(c.status, 200);
    const id = c.body.id;
    const P = (action, body, who) => s.api('POST', `/v1/admin/cms/items/${id}/${action}`, body ?? {}, who.token);
    // pas de raccourci : on ne publie pas un brouillon
    assert.equal((await P('publish', {}, t.pub)).status, 409);
    assert.equal((await P('review', { decision: 'approve' }, t.r1)).status, 409, 'relecture impossible avant soumission');
    assert.equal((await s.api('GET', '/v1/admin/cms/items', undefined, t.learner.token)).status, 403);
    assert.equal((await P('submit', {}, t.learner)).status, 403);
    assert.equal((await P('submit', {}, t.author)).status, 200);
    // l'auteur ne relit pas son travail ; il n'a de toute façon pas le rôle reviewer, mais un auteur-relecteur est aussi bloqué
    s.setRoles(t.author.id, ['author', 'reviewer']);
    assert.equal((await P('review', { decision: 'approve' }, t.author)).body.error, 'self_review_forbidden');
    s.setRoles(t.author.id, ['author']);
    assert.equal((await P('review', { decision: 'approve' }, t.r1)).status, 200);
    assert.equal((await P('review', { decision: 'approve' }, t.r1)).status, 409, 'un relecteur ne compte qu\'une fois');
    assert.equal((await P('validate', {}, t.pub)).body.error, 'double_review_required');
    assert.equal((await P('review', { decision: 'approve' }, t.r2)).status, 200);
    assert.equal((await P('validate', {}, t.learner)).status, 403);
    assert.equal((await P('validate', {}, t.pub)).status, 200);
    const pub = await P('publish', {}, t.pub);
    assert.equal(pub.status, 200);
    assert.equal(pub.body.publishedVersion, 1);
    const detail = await s.api('GET', `/v1/admin/cms/items/${id}`, undefined, t.pub.token);
    assert.equal(detail.body.status, 'published');
    assert.equal(detail.body.reliability.score, 45 / 3 + 40 + 10 + 5 /* 1 source = 15 */);
    assert.ok(s.app.db.prepare("SELECT COUNT(*) n FROM audit_log WHERE action LIKE 'cms.%'").get().n >= 6);
  } finally { await s.close(); }
});

test('versionnage : modifier crée une version et annule les relectures ; la version publiée reste en ligne', async () => {
  const s = await start();
  try {
    const t = await team(s);
    const id = (await s.api('POST', '/v1/admin/cms/items', lesson(), t.author.token)).body.id;
    const P = (a, b, w) => s.api('POST', `/v1/admin/cms/items/${id}/${a}`, b ?? {}, w.token);
    await P('submit', {}, t.author);
    await P('review', { decision: 'approve' }, t.r1);
    await P('review', { decision: 'approve' }, t.r2);
    await P('validate', {}, t.pub);
    await P('publish', {}, t.pub);
    const upd = await s.api('PUT', `/v1/admin/cms/items/${id}`, { body: { topic: 'complexes', format: 'latex', body: '\\section{V2} $z$' } }, t.author.token);
    assert.equal(upd.body.version, 2);
    assert.equal(upd.body.status, 'draft');
    const d = await s.api('GET', `/v1/admin/cms/items/${id}`, undefined, t.author.token);
    assert.equal(d.body.publishedVersion, 1);
    assert.equal(d.body.approvals, 0);
    assert.equal(d.body.versions.length, 2);
    const v1 = await s.api('GET', `/v1/admin/cms/items/${id}/versions/1`, undefined, t.author.token);
    assert.match(v1.body.body.body, /Module/);
    assert.equal((await s.api('POST', `/v1/admin/cms/items/${id}/restore`, { version: 1 }, t.author.token)).body.version, 3);
    // un autre auteur ne modifie pas le travail d'autrui
    const other = await s.user(['author']);
    assert.equal((await s.api('PUT', `/v1/admin/cms/items/${id}`, { title: 'x' }, other.token)).status, 403);
  } finally { await s.close(); }
});

test('LaTeX invalide refusé à la soumission ; « changes » renvoie en rédaction', async () => {
  const s = await start();
  try {
    const t = await team(s);
    const bad = await s.api('POST', '/v1/admin/cms/items', lesson({ body: { topic: 'x', format: 'latex', body: '\\begin{theorem} $a' } }), t.author.token);
    const sub = await s.api('POST', `/v1/admin/cms/items/${bad.body.id}/submit`, {}, t.author.token);
    assert.equal(sub.status, 422);
    assert.ok(sub.body.errors.length >= 2);
    const ok = (await s.api('POST', '/v1/admin/cms/items', lesson(), t.author.token)).body.id;
    await s.api('POST', `/v1/admin/cms/items/${ok}/submit`, {}, t.author.token);
    assert.equal((await s.api('POST', `/v1/admin/cms/items/${ok}/review`, { decision: 'changes' }, t.r1.token)).status, 400, 'une demande de modification exige une note');
    const r = await s.api('POST', `/v1/admin/cms/items/${ok}/review`, { decision: 'changes', note: 'Source manquante pour la preuve' }, t.r1.token);
    assert.equal(r.status, 200);
    assert.equal((await s.api('GET', `/v1/admin/cms/items/${ok}`, undefined, t.author.token)).body.status, 'draft');
  } finally { await s.close(); }
});

test('licences : une annale ne se publie pas sans licence valide ; le registre bloque l\'expirée', async () => {
  const s = await start();
  try {
    const t = await team(s);
    const annale = { kind: 'annale', title: 'ISE 2024', lang: 'fr', subject: 'mathematiques', exam: 'ise', body: { exam: 'ise', year: 2024, title: 'ISE 2024', pdfUrl: 'https://example.test/a.pdf', themes: [{ chapter: 'complexes', count: 3 }] }, sources: [{ title: 'Éditeur' }] };
    const id = (await s.api('POST', '/v1/admin/cms/items', annale, t.author.token)).body.id;
    const P = (a, b, w) => s.api('POST', `/v1/admin/cms/items/${id}/${a}`, b ?? {}, w.token);
    await P('submit', {}, t.author);
    await P('review', { decision: 'approve' }, t.r1);
    await P('review', { decision: 'approve' }, t.r2);
    await P('validate', {}, t.pub);
    const blocked = await P('publish', {}, t.pub);
    assert.equal(blocked.status, 409);
    assert.deepEqual(blocked.body.blockers, ['license_missing']);
    // seul publisher/admin gère le registre
    assert.equal((await s.api('POST', '/v1/admin/licenses', { name: 'L', holder: 'H' }, t.author.token)).status, 403);
    const lic = await s.api('POST', '/v1/admin/licenses', { name: 'Accord éditeur', holder: 'Ministère (exemple)', validUntil: '2000-01-01' }, t.pub.token);
    await s.api('PUT', `/v1/admin/cms/items/${id}`, { licenseId: lic.body.id }, t.author.token);
    await P('submit', {}, t.author);
    await P('review', { decision: 'approve' }, t.r1);
    await P('review', { decision: 'approve' }, t.r2);
    await P('validate', {}, t.pub);
    assert.deepEqual((await P('publish', {}, t.pub)).body.blockers, ['license_invalid_or_expired']);
    await s.api('PUT', `/v1/admin/licenses/${lic.body.id}`, { validUntil: '2999-01-01' }, t.pub.token);
    assert.equal((await P('publish', {}, t.pub)).status, 200);
    const list = await s.api('GET', '/v1/admin/licenses', undefined, t.pub.token);
    assert.equal(list.body.licenses[0].valid, true);
  } finally { await s.close(); }
});

test('sources obligatoires pour une leçon', async () => {
  const s = await start();
  try {
    const t = await team(s);
    const id = (await s.api('POST', '/v1/admin/cms/items', lesson({ sources: [] }), t.author.token)).body.id;
    const P = (a, b, w) => s.api('POST', `/v1/admin/cms/items/${id}/${a}`, b ?? {}, w.token);
    await P('submit', {}, t.author); await P('review', { decision: 'approve' }, t.r1); await P('review', { decision: 'approve' }, t.r2); await P('validate', {}, t.pub);
    assert.deepEqual((await P('publish', {}, t.pub)).body.blockers, ['sources_missing']);
  } finally { await s.close(); }
});

test('import en masse : JSON de pack (mêmes règles que validate-pack) et CSV de QCM', async () => {
  const s = await start();
  try {
    const t = await team(s);
    const pack = { format: 'mozlearn-pack', schema: 1, id: 'demo', version: 1, lang: 'fr', title: 'Demo', scope: { subject: 'mathematiques', exam: 'ise' }, generated: { by: 'ai', model: 'modele-x' }, reviewed: 0,
      topics: [{ id: 'complexes', subject: 'mathematiques', name: 'Complexes' }],
      lessons: [{ id: 'l1', topic: 'complexes', title: 'Leçon', format: 'latex', body: '\\section{A} $z$' }],
      questions: [{ id: 'q1', topic: 'complexes', chapter: 'complexes', kind: 'single', statement: 'Module de $3+4i$ ?', choices: [{ label: '5', correct: true }, { label: '7', correct: false }] }],
      annales: [{ id: 'a1', exam: 'ise', year: 2024, title: 'ISE 2024', themes: [{ chapter: 'complexes', count: 1 }] }] };
    assert.equal((await s.api('POST', '/v1/admin/import', { format: 'json', content: pack }, t.learner.token)).status, 403);
    const dry = await s.api('POST', '/v1/admin/import', { format: 'json', content: pack, dryRun: true }, t.author.token);
    assert.equal(dry.body.wouldCreate, 4);
    const ok = await s.api('POST', '/v1/admin/import', { format: 'json', content: pack }, t.author.token);
    assert.equal(ok.body.created, 4);
    assert.equal(s.app.db.prepare("SELECT COUNT(*) n FROM cms_items WHERE status='draft'").get().n, 4, 'tout arrive en brouillon');
    // pack invalide : rien n'est écrit
    const broken = structuredClone(pack);
    broken.questions[0].choices[1].correct = true;
    broken.lessons[0].body = '\\begin{theorem} $x';
    const bad = await s.api('POST', '/v1/admin/import', { format: 'json', content: broken }, t.author.token);
    assert.equal(bad.status, 422);
    assert.ok(bad.body.errors.length >= 2);
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM cms_items').get().n, 4);
    const csv = 'topic,chapter,statement,choice1,choice2,choice3,correct,explanation,difficulty\ncomplexes,complexes,"Module de 3+4i ?",5,7,"1,5",1,Pythagore,2\nalgebre,eq,Racine de x2=4,2,3,4,1,,1\n';
    const c = await s.api('POST', '/v1/admin/import', { format: 'csv', lang: 'fr', subject: 'mathematiques', content: csv }, t.author.token);
    assert.equal(c.status, 200, JSON.stringify(c.body));
    assert.equal(c.body.created, 2);
    const badCsv = await s.api('POST', '/v1/admin/import', { format: 'csv', lang: 'fr', subject: 'm', content: 'topic,chapter,statement,choice1,choice2,correct\nx,y,Question ?,a,b,3\n' }, t.author.token);
    assert.equal(badCsv.status, 422);
  } finally { await s.close(); }
});

test('RBAC : chaque rôle ne fait que son travail ; gestion des rôles par l\'admin ; suspension', async () => {
  const s = await start();
  try {
    const admin = await s.login('admin@example.test'); // ADMIN_EMAILS
    assert.ok((await s.api('GET', '/v1/me', undefined, admin.token)).body.roles.includes('admin'));
    const learner = await s.user();
    const support = await s.user(['support']);
    const mod = await s.user(['moderator']);
    for (const path of ['/v1/admin/users', '/v1/admin/audit', '/v1/admin/flags', '/v1/admin/kpi', '/v1/admin/tickets']) assert.equal((await s.api('GET', path, undefined, learner.token)).status, 403, path);
    assert.equal((await s.api('GET', '/v1/admin/tickets', undefined, support.token)).status, 200);
    assert.equal((await s.api('GET', '/v1/admin/tickets', undefined, mod.token)).status, 403);
    assert.equal((await s.api('GET', '/v1/admin/audit', undefined, support.token)).status, 403);
    assert.equal((await s.api('PUT', `/v1/admin/users/${learner.id}/roles`, { roles: ['admin'] }, support.token)).status, 403);
    // le support voit les coordonnées masquées, l'admin en clair
    const masked = (await s.api('GET', '/v1/admin/users', undefined, support.token)).body.users.find((u) => u.id === learner.id);
    assert.ok(masked.email.includes('***'));
    const full = (await s.api('GET', '/v1/admin/users', undefined, admin.token)).body.users.find((u) => u.id === learner.id);
    assert.ok(full.email.includes('@example.test') && !full.email.includes('***'));
    assert.equal((await s.api('PUT', `/v1/admin/users/${learner.id}/roles`, { roles: ['superuser'] }, admin.token)).status, 400);
    assert.deepEqual((await s.api('PUT', `/v1/admin/users/${learner.id}/roles`, { roles: ['author'] }, admin.token)).body.roles.sort(), ['author', 'learner']);
    assert.equal((await s.api('GET', '/v1/admin/cms/items', undefined, learner.token)).status, 200, 'le nouveau rôle agit tout de suite');
    assert.equal((await s.api('PUT', `/v1/admin/users/${admin.id}/roles`, { roles: [] }, admin.token)).status, 409);
    // suspension : coupe les sessions
    assert.equal((await s.api('POST', `/v1/admin/users/${learner.id}/suspend`, { suspended: true }, admin.token)).status, 200);
    assert.equal((await s.api('GET', '/v1/me', undefined, learner.token)).status, 401);
    // l'audit est chaîné et vérifiable ; une altération est détectée
    assert.equal((await s.api('GET', '/v1/admin/audit/verify', undefined, admin.token)).body.ok, true);
    s.app.db.prepare("UPDATE audit_log SET action='user.fake' WHERE id=1").run();
    assert.equal((await s.api('GET', '/v1/admin/audit/verify', undefined, admin.token)).body.ok, false);
  } finally { await s.close(); }
});

const sha = (b) => createHash('sha256').update(b).digest('hex');

async function publishedPack(s, t, { access = 'free' } = {}) {
  const id = (await s.api('POST', '/v1/admin/cms/items', lesson({ body: { topic: 'complexes', format: 'latex', body: '\\section{A}' + ' texte $z$'.repeat(200) } }), t.author.token)).body.id;
  const P = (a, b, w) => s.api('POST', `/v1/admin/cms/items/${id}/${a}`, b ?? {}, w.token);
  await P('submit', {}, t.author); await P('review', { decision: 'approve' }, t.r1); await P('review', { decision: 'approve' }, t.r2); await P('validate', {}, t.pub); await P('publish', {}, t.pub);
  return s.api('POST', '/v1/admin/packs/publish', { id: 'ise-maths-fr', title: 'ISE — Mathématiques', lang: 'fr', subject: 'mathematiques', exam: 'ise', access }, t.pub.token);
}

test('packs : manifeste, SHA-256, checksum global, Range (206/416), versions', async () => {
  const s = await start();
  try {
    const t = await team(s);
    assert.equal((await s.api('POST', '/v1/admin/packs/publish', { id: 'vide', title: 'V', lang: 'fr', subject: 'm' }, t.pub.token)).status, 422, 'aucun contenu publié = aucun pack');
    const pub = await publishedPack(s, t);
    assert.equal(pub.status, 200, JSON.stringify(pub.body));
    assert.equal(pub.body.version, 1);
    const list = await s.api('GET', '/v1/packs');
    assert.equal(list.body.packs.length, 1);
    const entry = list.body.packs[0];
    const man = (await s.api('GET', '/v1/packs/ise-maths-fr/manifest')).body;
    assert.equal(man.main, 'pack.json');
    assert.equal(entry.checksum, sha(man.files.map((f) => f.sha256).join('')));
    const full = await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json?v=1');
    assert.equal(full.status, 200);
    assert.equal(full.headers.get('accept-ranges'), 'bytes');
    assert.equal(sha(full.buf), man.files[0].sha256);
    assert.equal(full.buf.length, man.files[0].size);
    const json = JSON.parse(full.buf.toString());
    assert.equal(json.format, 'mozlearn-pack');
    assert.equal(json.reviewed, 1);
    // Range : début, milieu, suffixe, fin ouverte
    const total = full.buf.length;
    const r1 = await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json?v=1', undefined, undefined, { Range: 'bytes=0-99' });
    assert.equal(r1.status, 206);
    assert.equal(r1.headers.get('content-range'), `bytes 0-99/${total}`);
    assert.deepEqual(r1.buf, full.buf.subarray(0, 100));
    const r2 = await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json', undefined, undefined, { Range: 'bytes=100-' });
    assert.equal(r2.headers.get('content-range'), `bytes 100-${total - 1}/${total}`);
    assert.deepEqual(Buffer.concat([r1.buf, r2.buf]), full.buf);
    const r3 = await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json', undefined, undefined, { Range: 'bytes=-50' });
    assert.deepEqual(r3.buf, full.buf.subarray(total - 50));
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json', undefined, undefined, { Range: `bytes=${total + 5}-` })).status, 416);
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/files/..%2Fsecret')).status, 404);
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json?v=9')).status, 404);
    // contrat c1
    const c1 = await s.api('GET', '/v1/content/packs?exam=ise&lang=fr');
    assert.equal(c1.body.packs[0].scope.subject, 'mathematiques');
    // nouvelle version : l'ancienne reste téléchargeable
    const again = await s.api('POST', '/v1/admin/packs/publish', { id: 'ise-maths-fr', title: 'ISE — Mathématiques', lang: 'fr', subject: 'mathematiques', exam: 'ise' }, t.pub.token);
    assert.equal(again.body.version, 2);
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/files/pack.json?v=1')).status, 200);
    assert.equal((await s.api('GET', '/v1/packs')).body.packs[0].version, 2);
    assert.equal((await s.api('POST', '/v1/admin/packs/ise-maths-fr/withdraw', {}, t.pub.token)).status, 200);
    assert.equal((await s.api('GET', '/v1/packs')).body.packs.length, 0);
  } finally { await s.close(); }
});

test('packs premium : téléchargement réservé aux détenteurs d\'un droit d\'accès', async () => {
  const s = await start();
  try {
    const t = await team(s);
    await publishedPack(s, t, { access: 'premium' });
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/manifest')).status, 401);
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/manifest', undefined, t.learner.token)).status, 403);
    s.app.db.prepare("INSERT INTO entitlements(id,user_id,plan_id,payment_id,granted_at,valid_until) VALUES('e1',?, 'p','pay1',?,NULL)").run(t.learner.id, s.clock.t);
    assert.equal((await s.api('GET', '/v1/packs/ise-maths-fr/manifest', undefined, t.learner.token)).status, 200);
    assert.equal((await s.api('GET', '/v1/packs')).body.packs[0].access, 'premium', 'le catalogue reste visible');
  } finally { await s.close(); }
});
