import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from './helpers.mjs';
import { backup } from '../scripts/backup.mjs';
import { loadtest } from '../scripts/loadtest.mjs';
import { RefusalAiProvider } from '../src/providers.mjs';
import { validatePack, validateLatex } from '../src/packvalidate.mjs';

test('catalogue : dates sourcées, non vérifiées par défaut, validation par une AUTRE personne, historique', async () => {
  const s = await start();
  try {
    const author = await s.user(['author']);
    const reviewer = await s.user(['reviewer']);
    const learner = await s.user();
    assert.equal((await s.api('PUT', '/v1/admin/catalog/exams/ise', { country: 'MZ', name: 'ISE' }, learner.token)).status, 403);
    await s.api('PUT', '/v1/admin/catalog/exams/ise', { country: 'MZ', name: 'Concours ISE (exemple)', sourceUrl: 'https://example.test' }, author.token);
    assert.equal((await s.api('PUT', '/v1/admin/catalog/events/ev1', { examId: 'ise', kind: 'exam', date: '2027-02-30', source: 'x' }, author.token)).status, 400, 'date impossible');
    assert.equal((await s.api('PUT', '/v1/admin/catalog/events/ev1', { examId: 'ise', kind: 'exam', date: '2027-03-01' }, author.token)).status, 400, 'source obligatoire');
    await s.api('PUT', '/v1/admin/catalog/events/ev1', { examId: 'ise', kind: 'exam', date: '2027-03-01', source: 'Avis officiel (exemple)' }, author.token);
    const since = s.clock.t - 1000;
    let ex = (await s.api('GET', '/v1/catalog/exams/ise')).body;
    assert.equal(ex.verified, false);
    assert.equal(ex.events[0].verified, false);
    assert.equal((await s.api('POST', '/v1/admin/catalog/events/ev1/verify', {}, author.token)).status, 403, 'rôle insuffisant');
    s.setRoles(author.id, ['author', 'reviewer']);
    assert.equal((await s.api('POST', '/v1/admin/catalog/events/ev1/verify', {}, author.token)).body.error, 'second_person_required');
    s.setRoles(author.id, ['author']);
    assert.equal((await s.api('POST', '/v1/admin/catalog/events/ev1/verify', {}, reviewer.token)).body.verified, true);
    // changement de date : repasse en non vérifié et l'historique garde l'ancienne valeur
    s.clock.t += 5000;
    await s.api('PUT', '/v1/admin/catalog/events/ev1', { examId: 'ise', kind: 'exam', date: '2027-03-08', source: 'Communiqué rectificatif (exemple)' }, author.token);
    ex = (await s.api('GET', '/v1/catalog/exams/ise')).body;
    assert.equal(ex.events[0].date, '2027-03-08');
    assert.equal(ex.events[0].verified, false);
    const hist = (await s.api('GET', '/v1/admin/catalog/events/ev1/history', undefined, author.token)).body.history;
    assert.deepEqual(hist.map((h) => [h.old_date, h.new_date]), [[null, '2027-03-01'], ['2027-03-01', '2027-03-08']]);
    const upd = (await s.api('GET', `/v1/catalog/updates?since=${since}`)).body;
    assert.equal(upd.events.length, 1);
    assert.equal((await s.api('GET', `/v1/catalog/updates?since=${s.clock.t + 10}`)).body.events.length, 0);
    // signalement idempotent + validation
    const rep = { id: 'rp1', examId: 'ise', kind: 'wrong_info', field: 'dates', message: 'La date semble erronée selon le site officiel.' };
    assert.equal((await s.api('POST', '/v1/catalog/reports', { ...rep, message: 'court' }, learner.token)).status, 400);
    assert.equal((await s.api('POST', '/v1/catalog/reports', rep, learner.token)).body.id, 'rp1');
    assert.equal((await s.api('POST', '/v1/catalog/reports', rep, learner.token)).body.id, 'rp1');
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM catalog_reports').get().n, 1);
  } finally { await s.close(); }
});

test('notifications : préférences, heures calmes et plafond respectés par l\'envoi serveur', async () => {
  const s = await start();
  try {
    const support = await s.user(['support']);
    const u = await s.user();
    const send = (category = 'study') => s.api('POST', '/v1/admin/notifications/send', { userId: u.id, channel: 'push', category, title: 'Rappel', body: 'Séance du jour' }, support.token);
    assert.equal((await s.api('POST', '/v1/admin/notifications/send', {}, u.token)).status, 403);
    const noon = new Date(s.clock.t);
    noon.setUTCHours(12, 0, 0, 0);
    s.clock.t = noon.getTime();
    const sup = await s.refresh(support);
    const sendS = (category = 'study') => s.api('POST', '/v1/admin/notifications/send', { userId: u.id, channel: 'push', category, title: 'Rappel', body: 'Séance du jour' }, sup);
    assert.equal((await sendS()).body.status, 'logged', 'journal : aucun fournisseur push branché');
    assert.equal((await sendS('marketing')).body.status, 'suppressed_preference', 'marketing désactivé par défaut');
    const uTok = await s.refresh(u);
    await s.api('PUT', '/v1/notifications/prefs', { categories: { study: true }, quiet: { enabled: true, start: '11:00', end: '13:00', utcOffsetMin: 0 }, dailyCap: 2 }, uTok);
    assert.equal((await sendS()).body.status, 'suppressed_quiet_hours');
    await s.api('PUT', '/v1/notifications/prefs', { categories: { study: true }, quiet: { enabled: false, start: '11:00', end: '13:00' }, dailyCap: 2 }, uTok);
    assert.equal((await sendS()).body.status, 'logged');
    assert.equal((await sendS()).body.status, 'suppressed_cap');
    assert.equal((await s.api('PUT', '/v1/notifications/prefs', { categories: { inconnue: true }, quiet: { enabled: true, start: '25:00', end: '07:00' } }, uTok)).status, 400);
    assert.equal((await s.api('POST', '/v1/notifications/push-tokens', { token: 'tok123', platform: 'android' }, uTok)).status, 204);
  } finally { await s.close(); }
});

test('support : ticket idempotent, échange, statut jamais inventé, base de connaissances publique', async () => {
  const s = await start();
  try {
    const u = await s.user();
    const staff = await s.user(['support']);
    const t = { id: 'tk1', category: 'bug', subject: 'Problème de synchro', body: 'Rien ne se synchronise', report: { app: '1.0' } };
    const r1 = await s.api('POST', '/v1/support/tickets', t, u.token);
    const r2 = await s.api('POST', '/v1/support/tickets', t, u.token);
    assert.equal(r1.body.ref, r2.body.ref);
    assert.match(r1.body.ref, /^MZ-[0-9A-F]{8}$/);
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM tickets').get().n, 1);
    assert.equal((await s.api('POST', '/v1/support/tickets', { ...t, id: 'tk2', subject: '' }, u.token)).status, 400);
    assert.equal((await s.api('POST', '/v1/admin/tickets/tk1/reply', { body: 'Merci, nous regardons.' }, staff.token)).status, 200);
    const mine = (await s.api('GET', '/v1/support/tickets/tk1', undefined, u.token)).body;
    assert.equal(mine.messages[0].staff, 1);
    assert.equal((await s.api('GET', '/v1/support/tickets/tk1', undefined, (await s.user()).token)).status, 404);
    assert.deepEqual((await s.api('GET', '/v1/status')).body, { state: 'unknown' });
    await s.api('PUT', '/v1/admin/status', { state: 'degraded', message: 'Paiements lents' }, staff.token);
    assert.equal((await s.api('GET', '/v1/status')).body.state, 'degraded');
    await s.api('PUT', '/v1/admin/kb/reinitialiser-code', { lang: 'fr', title: 'Je ne reçois pas mon code', body: 'Vérifiez le numéro.', status: 'published' }, staff.token);
    await s.api('PUT', '/v1/admin/kb/brouillon', { lang: 'fr', title: 'Brouillon', body: 'x' }, staff.token);
    assert.equal((await s.api('GET', '/v1/kb?lang=fr&q=code')).body.articles.length, 1, 'les brouillons restent privés');
  } finally { await s.close(); }
});

test('analytique : refusée sans consentement, validée, aucun texte libre', async () => {
  const s = await start();
  try {
    const ev = { anonId: 'anon_abcdef123456', lang: 'fr', events: [{ name: 'screen_view', props: { screen: 'home' }, hour: 1767225600000 }] };
    assert.equal((await s.api('POST', '/v1/analytics/events', ev)).body.error, 'consent_required');
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM analytics_events').get().n, 0);
    assert.equal((await s.api('POST', '/v1/analytics/events', ev, undefined, { 'X-Consent': 'usage_analytics' })).body.accepted, 1);
    const free = { ...ev, events: [{ name: 'screen_view', props: { note: 'Bonjour je suis Jean Dupont' }, hour: 1 }] };
    assert.equal((await s.api('POST', '/v1/analytics/events', free, undefined, { 'X-Consent': 'usage_analytics' })).status, 400);
    assert.equal((await s.api('POST', '/v1/analytics/events', { ...ev, events: new Array(51).fill(ev.events[0]) }, undefined, { 'X-Consent': 'usage_analytics' })).status, 400);
    // consentement enregistré côté compte, puis retiré
    const u = await s.adult();
    assert.equal((await s.api('POST', '/v1/analytics/events', ev, u.token)).status, 403);
    await s.api('PUT', '/v1/consents/usage_analytics', { granted: true }, u.token);
    assert.equal((await s.api('POST', '/v1/analytics/events', ev, u.token)).status, 200);
    await s.api('PUT', '/v1/consents/usage_analytics', { granted: false }, u.token);
    assert.equal((await s.api('POST', '/v1/analytics/events', ev, u.token)).status, 403);
  } finally { await s.close(); }
});

test('IA : refus par défaut (rien d\'inventé), quotas, cache, journal sans contenu', async () => {
  const s = await start();
  try {
    const u = await s.user();
    const q = { messages: [{ role: 'user', content: 'Explique les nombres complexes' }], lang: 'fr' };
    assert.equal((await s.api('POST', '/v1/ai/chat', q, u.token)).body.error, 'ai_unavailable');
    assert.ok(s.app.providers.ai instanceof RefusalAiProvider);
    assert.equal((await s.api('GET', '/v1/ai/quota', undefined, u.token)).body.used, 0, 'un refus ne consomme pas de quota');
    assert.equal((await s.api('POST', '/v1/ai/chat', { messages: [] }, u.token)).status, 400);
    assert.equal((await s.api('POST', '/v1/ai/chat', { messages: [{ role: 'assistant', content: 'x' }] }, u.token)).status, 400);
  } finally { await s.close(); }
  let calls = 0;
  const fake = { name: 'fake', async complete({ messages }) { calls++; return { text: `Réponse ${calls}`, model: 'm-test', sources: [] }; } };
  const s2 = await start({ config: { aiDailyQuota: 2 }, deps: { aiProvider: fake } });
  try {
    const u = await s2.user();
    const ask = (c) => s2.api('POST', '/v1/ai/chat', { messages: [{ role: 'user', content: c }], lang: 'fr' }, u.token);
    const a = await ask('Question 1');
    assert.equal(a.body.cached, false);
    assert.equal(a.body.reviewed, false);
    const again = await ask('  question 1 ');
    assert.equal(again.body.cached, true);
    assert.equal(again.body.text, a.body.text);
    assert.equal(calls, 1);
    assert.equal((await ask('Question 2')).status, 200);
    const over = await ask('Question 3');
    assert.equal(over.status, 429);
    assert.equal(over.body.error, 'quota_exceeded');
    assert.equal((await ask('Question 1')).status, 200, 'le cache reste servi quota épuisé');
    const rows = s2.app.db.prepare('SELECT * FROM ai_log').all();
    assert.ok(rows.length >= 3);
    assert.ok(!JSON.stringify(rows).includes('Question'), 'le journal ne contient jamais le texte des questions');
    // un abonné a un quota supérieur
    s2.app.db.prepare("INSERT INTO entitlements(id,user_id,plan_id,payment_id,granted_at) VALUES('e',?,'p','pp',?)").run(u.id, s2.clock.t);
    assert.equal((await ask('Question 3')).status, 200);
  } finally { await s2.close(); }
});

test('feature flags (déploiement progressif déterministe) et A/B testing', async () => {
  const s = await start();
  try {
    const admin = await s.login('admin@example.test');
    const users = [];
    for (let i = 0; i < 40; i++) users.push(await s.user());
    assert.equal((await s.api('PUT', '/v1/admin/flags/nouvelle_home', { enabled: true }, users[0].token)).status, 403);
    await s.api('PUT', '/v1/admin/flags/nouvelle_home', { enabled: true, rolloutPercent: 50, description: 'test' }, admin.token);
    await s.api('PUT', '/v1/admin/flags/off', { enabled: false }, admin.token);
    await s.api('PUT', '/v1/admin/flags/mz_only', { enabled: true, countries: ['MZ'] }, admin.token);
    const on = [];
    for (const u of users) {
      const f1 = (await s.api('GET', '/v1/flags', undefined, u.token)).body.flags;
      const f2 = (await s.api('GET', '/v1/flags', undefined, u.token)).body.flags;
      assert.deepEqual(f1, f2, 'stable pour un même utilisateur');
      assert.equal(f1.off, false);
      assert.equal(f1.mz_only, false);
      on.push(f1.nouvelle_home);
    }
    const share = on.filter(Boolean).length / on.length;
    assert.ok(share > 0.2 && share < 0.8, `répartition ~50 % (${share})`);
    assert.equal((await s.api('GET', '/v1/flags?country=MZ&anon=x')).body.flags.mz_only, true);
    // expériences
    const exp = await s.api('POST', '/v1/admin/experiments', { key: 'prix_ecran', variants: [{ name: 'a', weight: 1 }, { name: 'b', weight: 1 }] }, admin.token);
    assert.equal(exp.status, 200);
    assert.equal((await s.api('POST', '/v1/admin/experiments', { key: 'x', variants: [{ name: 'a' }] }, admin.token)).status, 400);
    const seen = new Set();
    for (const u of users.slice(0, 20)) {
      const v = (await s.api('GET', '/v1/experiments/assign?key=prix_ecran', undefined, u.token)).body.variant;
      assert.equal((await s.api('GET', '/v1/experiments/assign?key=prix_ecran', undefined, u.token)).body.variant, v);
      seen.add(v);
    }
    assert.equal(seen.size, 2);
    const stranger = await s.user();
    assert.equal((await s.api('POST', '/v1/experiments/convert', { key: 'prix_ecran' }, stranger.token)).status, 409, 'pas de conversion sans exposition');
    await s.api('POST', '/v1/experiments/convert', { key: 'prix_ecran' }, users[0].token);
    const res = (await s.api('GET', '/v1/admin/experiments', undefined, admin.token)).body.experiments[0];
    assert.equal(res.variants.reduce((a, v) => a + v.exposures, 0), 20);
    assert.equal(res.variants.reduce((a, v) => a + v.conversions, 0), 1);
    assert.ok(res.variants.some((v) => v.rate === null || typeof v.rate === 'number'));
  } finally { await s.close(); }
});

test('KPI : états vides honnêtes puis valeurs calculées depuis les données réelles', async () => {
  const s = await start({ config: { refreshTtlSec: 1e9 } });
  try {
    const admin = await s.login('admin@example.test');
    const k0 = (await s.api('GET', '/v1/admin/kpi', undefined, admin.token)).body;
    assert.equal(k0.conversion.rate, 0, 'un seul compte (l\'admin) et aucun paiement = 0 réel');
    assert.equal(k0.nps.score, null);
    assert.equal(k0.nps.responses, 0);
    assert.equal(k0.retention.d1.rate, null, 'cohorte trop jeune : pas de taux');
    assert.deepEqual(k0.revenue, []);
    const u1 = await s.user();
    const u2 = await s.user();
    await s.api('POST', '/v1/nps', { score: 10 }, u1.token);
    await s.api('POST', '/v1/nps', { score: 3, comment: 'trop lent' }, u2.token);
    assert.equal((await s.api('POST', '/v1/nps', { score: 9 }, u1.token)).status, 409);
    assert.equal((await s.api('POST', '/v1/nps', { score: 11 }, (await s.user()).token)).status, 400);
    // J+1 : u1 revient le lendemain, u2 non
    s.clock.t += 86400000;
    const t1 = await s.refresh(u1);
    await s.api('GET', '/v1/me', undefined, t1);
    const k = (await s.api('GET', '/v1/admin/kpi', undefined, await s.refresh(admin))).body;
    assert.equal(k.nps.responses, 2);
    assert.equal(k.nps.score, 0, '1 promoteur, 1 détracteur sur 2 = 0');
    assert.equal(k.retention.d1.retained, 2, 'admin et u1 ont été actifs à J+1');
    assert.ok(k.retention.d1.eligible >= 3);
    assert.equal(k.activity.dau, 2);
    assert.equal(k.users.total, 3 /* admin, u1, u2 */ + 1 /* utilisateur NPS invalide */);
  } finally { await s.close(); }
});

test('KPI de conversion et revenus issus des paiements confirmés uniquement', async () => {
  const s = await start();
  try {
    const admin = await s.login('admin@example.test');
    await s.api('POST', '/v1/admin/plans', { id: 'p1', kind: 'day', code: 'D', title: 'Jour', priceAmount: 10, priceCurrency: 'MZN', durationDays: 1 }, admin.token);
    const u = await s.adult();
    const ref = (await s.api('POST', '/v1/payments', { idemKey: 'i', paymentId: 'pp1', planId: 'p1', method: 'card' }, u.token)).body.externalRef;
    let k = (await s.api('GET', '/v1/admin/kpi', undefined, admin.token)).body;
    assert.equal(k.conversion.payers, 0);
    const { signWebhook } = await import('../src/routes/payments.mjs');
    const raw = JSON.stringify({ eventId: 'e1', type: 'payment.confirmed', externalRef: ref, amount: 10, currency: 'MZN' });
    await s.api('POST', '/v1/webhooks/payments', raw, undefined, { 'X-MozLearn-Signature': signWebhook('whsec_test', raw, Math.floor(s.clock.t / 1000)) });
    k = (await s.api('GET', '/v1/admin/kpi', undefined, admin.token)).body;
    assert.equal(k.conversion.payers, 1);
    assert.equal(k.conversion.rate, 0.5);
    assert.deepEqual(k.revenue, [{ currency: 'MZN', net: 10, confirmed: 1, refunded: 0 }]);
  } finally { await s.close(); }
});

test('/health, /metrics (Prometheus), détection d\'abus, back-office statique sécurisé', async () => {
  const s = await start({ config: { metricsToken: 'mtok' } });
  try {
    const h = await s.api('GET', '/health');
    assert.equal(h.body.status, 'ok');
    assert.ok(h.body.schema >= 11);
    assert.equal((await s.api('GET', '/metrics')).status, 401);
    const m = await s.api('GET', '/metrics', undefined, 'mtok');
    assert.equal(m.status, 200);
    assert.match(m.headers.get('content-type'), /text\/plain/);
    assert.match(m.body, /# TYPE mozlearn_http_requests_total counter/);
    assert.match(m.body, /mozlearn_http_requests_total\{method="GET",route="\/health",status="200"\} 1/);
    assert.match(m.body, /mozlearn_users_total 0/);
    const page = await s.api('GET', '/admin/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
    assert.ok(!/<script>[^<]/.test(page.body) && !/ style="/.test(page.body), 'CSP stricte : aucun script ni style en ligne');
    assert.equal((await s.api('GET', '/admin/..%2Fsrc%2Fconfig.mjs')).status, 404);
    assert.equal((await s.api('GET', '/admin/%2e%2e/package.json')).status, 404);
    assert.equal((await s.api('GET', '/admin/app.js')).status, 200);
    const mod = await s.user(['moderator']);
    const ab = await s.api('GET', '/v1/admin/abuse', undefined, mod.token);
    assert.equal(ab.status, 200);
    assert.ok(Array.isArray(ab.body.byKind));
  } finally { await s.close(); }
});

test('sauvegarde (VACUUM INTO + rotation) et migrations idempotentes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mzbk-'));
  try {
    const dbPath = join(dir, 'live.db');
    const s = await start({ config: { dbPath } });
    await s.user();
    const out = join(dir, 'bk');
    const r1 = backup({ db: dbPath, out, keep: 2, now: new Date('2026-01-01T00:00:00Z') });
    backup({ db: dbPath, out, keep: 2, now: new Date('2026-01-02T00:00:00Z') });
    const r3 = backup({ db: dbPath, out, keep: 2, now: new Date('2026-01-03T00:00:00Z') });
    assert.ok(r1.bytes > 0);
    assert.equal(readdirSync(out).length, 2, 'rotation : 2 conservées');
    assert.equal(r3.removed.length, 1);
    const { DatabaseSync } = await import('node:sqlite');
    const copy = new DatabaseSync(r3.file, { readOnly: true });
    assert.equal(copy.prepare('SELECT COUNT(*) n FROM users').get().n, 1);
    copy.close();
    await s.close();
    const { openDb, migrate } = await import('../src/db.mjs');
    const db = openDb(dbPath);
    const v = migrate(db);
    assert.equal(migrate(db), v);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM schema_migrations').get().n, v);
    db.close();
    assert.throws(() => backup({ db: join(dir, 'absent.db'), out }), /introuvable/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('test de charge : le script fonctionne et le serveur tient sans erreur 5xx', async () => {
  const s = await start();
  try {
    const r = await loadtest({ url: s.base, path: '/health', concurrency: 10, duration: 1 });
    assert.ok(r.requests > 20);
    assert.equal(r.errors5xx, 0);
    assert.ok(r.latencyMs.p95 !== null);
  } finally { await s.close(); }
});

test('validateur de pack : règles de docs/PACK_FORMAT.md', () => {
  const base = { format: 'mozlearn-pack', schema: 1, id: 'ok', version: 1, lang: 'fr', title: 'T', scope: { subject: 'm' }, generated: { by: 'human' } };
  assert.equal(validatePack(base).errors.length, 0);
  assert.ok(validatePack({ ...base, generated: { by: 'ai' } }).errors.some((e) => e.path === 'generated.model'));
  assert.ok(validatePack({ ...base, reviewed: 1 }).errors.some((e) => e.path === 'reviewer'));
  assert.ok(validatePack({ ...base, annales: [{ id: 'a', exam: 'e', year: 2020, title: 't', pdfUrl: 'http://x' }] }).errors.some((e) => e.path.endsWith('pdfUrl')));
  assert.ok(validatePack({ ...base, lessons: [{ id: 'l', title: 't', format: 'latex', body: '\\frac{a}{b' }] }).errors.length > 0);
  assert.equal(validateLatex('\\section{A} $\\frac{1}{2}$ \\begin{theorem}x\\end{theorem}').errors.length, 0);
  assert.deepEqual(validateLatex('\\foo{a}').unsupported, [{ name: 'foo', count: 1 }]);
  assert.ok(validatePack({ ...base, questions: [{ id: 'q', topic: 't', chapter: 'c', kind: 'single', statement: 's', choices: [{ label: 'a', correct: true }, { label: 'b', correct: true }] }] }).errors.length > 0);
});

test('alias sans préfixe /v1 pour les contrats des lots g/i/j (/plans, /payments, /community, /status)', async () => {
  const s = await start();
  try {
    assert.deepEqual((await s.api('GET', '/plans?country=MZ')).body, { simulated: false, plans: [] });
    assert.equal((await s.api('GET', '/status')).body.state, 'unknown');
    const u = await s.adult();
    assert.equal((await s.api('GET', '/community/feed?since=0', undefined, u.token)).body.simulated, false);
    assert.equal((await s.api('POST', '/payments', { idemKey: 'i', paymentId: 'p', planId: 'nope', method: 'card' }, u.token)).status, 404);
    assert.equal((await s.api('POST', '/support/tickets', { id: 'a1', category: 'bug', subject: 's', body: 'b' }, u.token)).status, 200);
  } finally { await s.close(); }
});
