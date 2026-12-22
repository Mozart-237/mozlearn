import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { signToken } from '../src/security.mjs';

test('OTP e-mail : demande, vérification, compte créé, jeton valide', async () => {
  const s = await start();
  try {
    const r = await s.api('POST', '/v1/identity/email/request', { email: 'a@example.test' });
    assert.equal(r.status, 200);
    assert.ok('retryAfterSec' in r.body);
    assert.ok(!JSON.stringify(r.body).match(/\d{6}/), 'le code ne doit jamais être renvoyé par l\'API');
    const code = s.app.providers.otp.last('a@example.test').code;
    const v = await s.api('POST', '/v1/identity/email/verify', { email: 'a@example.test', code });
    assert.equal(v.status, 200);
    assert.equal(v.body.isNewAccount, true);
    const me = await s.api('GET', '/v1/me', undefined, v.body.token);
    assert.equal(me.body.email, 'a@example.test');
    assert.deepEqual(me.body.roles, ['learner']);
    // le code est à usage unique
    const again = await s.api('POST', '/v1/identity/email/verify', { email: 'a@example.test', code });
    assert.equal(again.status, 400);
  } finally { await s.close(); }
});

test('OTP par téléphone (E.164) et validation stricte', async () => {
  const s = await start();
  try {
    assert.equal((await s.api('POST', '/v1/identity/phone/request', { phone: '0612345' })).status, 400);
    assert.equal((await s.api('POST', '/v1/identity/email/request', { email: 'pas-un-email' })).status, 400);
    assert.equal((await s.api('POST', '/v1/identity/phone/request', { phone: '+258 84 123 4567' })).status, 200);
    const code = s.app.providers.otp.last('+258841234567').code;
    const v = await s.api('POST', '/v1/identity/phone/verify', { phone: '+258841234567', code });
    assert.equal(v.status, 200);
    assert.equal(v.body.phone, '+258841234567');
  } finally { await s.close(); }
});

test('OTP : mauvais code, blocage après N essais, expiration, délai de renvoi', async () => {
  const s = await start({ config: { otpMaxAttempts: 3 } });
  try {
    await s.api('POST', '/v1/identity/email/request', { email: 'b@example.test' });
    const good = s.app.providers.otp.last('b@example.test').code;
    const wrong = good === '000000' ? '111111' : '000000';
    for (let i = 0; i < 3; i++) assert.equal((await s.api('POST', '/v1/identity/email/verify', { email: 'b@example.test', code: wrong })).status, 400);
    const locked = await s.api('POST', '/v1/identity/email/verify', { email: 'b@example.test', code: good });
    assert.equal(locked.status, 429, 'le bon code est refusé une fois les essais épuisés');
    // expiration
    await s.api('POST', '/v1/identity/email/request', { email: 'c@example.test' });
    const c = s.app.providers.otp.last('c@example.test').code;
    s.clock.t += 11 * 60 * 1000;
    assert.equal((await s.api('POST', '/v1/identity/email/verify', { email: 'c@example.test', code: c })).status, 400);
  } finally { await s.close(); }
  const s2 = await start({ config: { otpCooldownSec: 60 } });
  try {
    assert.equal((await s2.api('POST', '/v1/identity/email/request', { email: 'd@example.test' })).status, 200);
    const r = await s2.api('POST', '/v1/identity/email/request', { email: 'd@example.test' });
    assert.equal(r.status, 429);
    assert.ok(r.headers.get('retry-after'));
  } finally { await s2.close(); }
});

test('jetons : falsifié, expiré, signé avec un autre secret = 401 ; rotation de secrets', async () => {
  const s = await start({ config: { tokenSecrets: ['secret-nouveau', 'secret-ancien'] } });
  try {
    const u = await s.user();
    assert.equal((await s.api('GET', '/v1/me', undefined, u.token)).status, 200);
    assert.equal((await s.api('GET', '/v1/me', undefined, u.token.slice(0, -2) + 'xx')).status, 401);
    assert.equal((await s.api('GET', '/v1/me')).status, 401);
    const forged = signToken(['autre-secret'], { sub: u.id, sid: u.sessionId, iat: 1, exp: 9e9 });
    assert.equal((await s.api('GET', '/v1/me', undefined, forged)).status, 401);
    // un jeton signé avec l'ANCIEN secret reste accepté (fenêtre de rotation)
    const old = signToken(['secret-ancien'], { sub: u.id, sid: u.sessionId, iat: 1, exp: Math.floor(s.clock.t / 1000) + 100 });
    assert.equal((await s.api('GET', '/v1/me', undefined, old)).status, 200);
    s.clock.t += 16 * 60 * 1000; // expiration (15 min)
    assert.equal((await s.api('GET', '/v1/me', undefined, u.token)).status, 401);
  } finally { await s.close(); }
});

test('refresh : rotation, et rejeu d\'un ancien jeton = session révoquée', async () => {
  const s = await start();
  try {
    const u = await s.user();
    const r1 = await s.api('POST', '/v1/identity/token/refresh', { refreshToken: u.refreshToken });
    assert.equal(r1.status, 200);
    assert.notEqual(r1.body.refreshToken, u.refreshToken);
    assert.equal((await s.api('GET', '/v1/me', undefined, r1.body.token)).status, 200);
    const replay = await s.api('POST', '/v1/identity/token/refresh', { refreshToken: u.refreshToken });
    assert.equal(replay.status, 401);
    // vol détecté : le nouveau jeton ne marche plus non plus
    assert.equal((await s.api('POST', '/v1/identity/token/refresh', { refreshToken: r1.body.refreshToken })).status, 401);
    assert.equal((await s.api('GET', '/v1/me', undefined, r1.body.token)).status, 401);
  } finally { await s.close(); }
});

test('sessions : liste, déconnexion à distance immédiate, revoke-others, limite', async () => {
  const s = await start({ config: { maxSessions: 3 } });
  try {
    const email = 'multi@example.test';
    const a = await s.login(email, { deviceId: 'tel-1', label: 'Téléphone', platform: 'android' });
    const b = await s.login(email, { deviceId: 'tel-2', label: 'Tablette', platform: 'android' });
    const list = await s.api('GET', '/v1/identity/sessions', undefined, a.token);
    assert.equal(list.body.sessions.length, 2);
    assert.equal(list.body.sessions.filter((x) => x.current).length, 1);
    assert.equal((await s.api('DELETE', `/v1/identity/sessions/${b.sessionId}`, undefined, a.token)).status, 204);
    assert.equal((await s.api('GET', '/v1/me', undefined, b.token)).status, 401, 'la session distante est coupée tout de suite');
    const c = await s.login(email);
    const d = await s.login(email);
    const e = await s.login(email); // 4e session : la plus ancienne saute
    assert.equal((await s.api('GET', '/v1/me', undefined, a.token)).status, 401);
    assert.equal((await s.api('POST', '/v1/identity/sessions/revoke-others', { keepSessionId: e.sessionId }, e.token)).status, 204);
    assert.equal((await s.api('GET', '/v1/me', undefined, c.token)).status, 401);
    assert.equal((await s.api('GET', '/v1/me', undefined, d.token)).status, 401);
    assert.equal((await s.api('GET', '/v1/me', undefined, e.token)).status, 200);
    // un utilisateur ne peut pas révoquer la session d'un autre
    const other = await s.user();
    assert.equal((await s.api('DELETE', `/v1/identity/sessions/${e.sessionId}`, undefined, other.token)).status, 404);
    assert.equal((await s.api('POST', '/v1/identity/logout', {}, e.token)).status, 204);
    assert.equal((await s.api('GET', '/v1/me', undefined, e.token)).status, 401);
  } finally { await s.close(); }
});

test('limitation de débit : 429 + Retry-After + événement d\'abus', async () => {
  const s = await start({ config: { limits: { auth: 3 } } });
  try {
    const out = [];
    for (let i = 0; i < 5; i++) out.push((await s.api('POST', '/v1/identity/email/request', { email: `r${i}@example.test` })).status);
    assert.deepEqual(out, [200, 200, 200, 429, 429]);
    const ab = s.app.db.prepare("SELECT COUNT(*) n FROM abuse_events WHERE kind='rate_limited'").get().n;
    assert.ok(ab >= 2);
  } finally { await s.close(); }
});

test('aucune donnée personnelle dans les journaux (e-mail, téléphone, code, jeton)', async () => {
  const s = await start({ config: { logLevel: 'debug' } });
  try {
    const u = await s.login('secret.person@example.test');
    await s.api('POST', '/v1/identity/phone/request', { phone: '+258841112222' });
    await s.api('GET', '/v1/me', undefined, u.token);
    await s.api('POST', '/v1/identity/email/verify', { email: 'secret.person@example.test', code: '123456' });
    const all = s.logs.join('\n');
    assert.ok(all.length > 0);
    for (const needle of ['secret.person', '841112222', u.token, u.refreshToken, s.app.providers.otp.outbox[0].code + '"']) assert.ok(!all.includes(needle), `fuite : ${needle}`);
  } finally { await s.close(); }
});

test('en-têtes de sécurité et production : OTP console interdit', async () => {
  const s = await start();
  try {
    const r = await s.api('GET', '/health');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
    assert.equal((await s.api('POST', '/v1/identity/email/request', '{pas du json')).status, 400);
    assert.equal((await s.api('DELETE', '/health')).status, 405);
    assert.equal((await s.api('GET', '/v1/inconnu')).status, 404);
  } finally { await s.close(); }
  const { loadConfig } = await import('../src/config.mjs');
  assert.throws(() => loadConfig({ NODE_ENV: 'production', TOKEN_SECRET: 'x', OTP_PEPPER: 'x', RECEIPT_SECRET: 'x' }), /console/);
  assert.throws(() => loadConfig({ NODE_ENV: 'production', OTP_PROVIDER: 'sms' }), /manquante/);
});

test('RGPD : export puis effacement du compte', async () => {
  const s = await start();
  try {
    const u = await s.user();
    await s.api('POST', '/v1/sync/push', { ops: [{ opId: 'o1', entity: 'bookmarks', entityId: 'b1', op: 'upsert', payload: { updated_at: 1 }, clientTime: 1 }] }, u.token);
    const ex = await s.api('GET', '/v1/me/export', undefined, u.token);
    assert.equal(ex.body.records.length, 1);
    assert.equal((await s.api('DELETE', '/v1/me', undefined, u.token)).status, 204);
    assert.equal((await s.api('GET', '/v1/me', undefined, u.token)).status, 401);
    assert.equal(s.app.db.prepare('SELECT COUNT(*) n FROM sync_records').get().n, 0);
  } finally { await s.close(); }
});
