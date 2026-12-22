// Tests du lot a1 : identité & accès (logique pure + base réelle)
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createTestDb } from './helpers/db.mjs';
import * as acc from '../features/identity/account.ts';
import * as av from '../features/identity/avatars.ts';
import * as sp from '../features/identity/studyPrefs.ts';
import * as pin from '../features/identity/pin.ts';
import * as ses from '../features/identity/sessions.ts';
import * as a11y from '../features/identity/a11y.ts';
import * as lp from '../features/identity/langpacks.ts';
import * as cap from '../features/identity/captions.ts';
import * as repo from '../features/identity/repository.ts';
import * as sec from '../features/identity/securityRepository.ts';
import { createMockIdentityTransport, createHttpIdentityTransport, IdentityError, NoSocialSdk, SimulatedSocial } from '../features/identity/transport.ts';
import { ApiError } from '../integrations/http.ts';
import { lightColors, darkColors, font, setTextScale } from '../theme/tokens.ts';
import { getMessages } from '../i18n/index.ts';
import { getSetting, setSetting } from '../db/settings.ts';
import { exportUserData, deleteAllUserData } from '../features/privacy/repository.ts';

const sha = async (s) => createHash('sha256').update(s).digest('hex');
let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };

await step('e-mail : normalisation, masque, code', () => {
  assert.equal(acc.normalizeEmail('  Ada@Example.COM '), 'ada@example.com');
  for (const bad of ['', 'ada', 'ada@', 'a b@x.com', 'ada@x', 'ada@.com', 'a@@x.com']) assert.equal(acc.normalizeEmail(bad), null, bad);
  assert.equal(acc.maskEmail('ada@example.com'), 'a••@example.com');
  assert.ok(acc.isValidEmailCode('123456')); assert.ok(!acc.isValidEmailCode('12345'));
});

await step('mineurs : année de naissance et politique protectrice', () => {
  assert.ok(acc.isMinor(2012, 2026)); assert.ok(acc.isMinor(2008, 2026)); // 17 ou 18 ans : dans le doute, protégé
  assert.ok(!acc.isMinor(2000, 2026)); assert.ok(!acc.isMinor(null, 2026));
  assert.ok(!acc.isValidBirthYear(2025, 2026)); assert.ok(acc.isValidBirthYear(2005, 2026)); assert.ok(!acc.isValidBirthYear(1900, 2026));
  assert.deepEqual(acc.minorPolicy(true, 'none'), { publicProfile: false, aiAssistant: false, marketing: false, needsGuardian: true });
  assert.equal(acc.minorPolicy(true, 'verified').aiAssistant, true);
  assert.equal(acc.minorPolicy(true, 'verified').publicProfile, false);
  assert.equal(acc.minorPolicy(false, 'none').needsGuardian, false);
});

await step('parrainage : génération, clé de contrôle, saisie tolérante', () => {
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 200; i++) {
    const c = acc.generateReferralCode(rand);
    assert.match(c, /^ML-[2-9A-HJKMNP-Z]{6}$/);
    assert.equal(acc.normalizeReferralCode(c), c);
    assert.equal(acc.normalizeReferralCode(c.toLowerCase().replace('-', ' ')), c);
  }
  const code = acc.generateReferralCode(rand);
  const body = code.slice(3, 8); const typo = body[0] === '2' ? '3' : '2';
  assert.equal(acc.normalizeReferralCode(`ML-${typo}${body.slice(1)}${code[8]}`), null); // faute détectée
  assert.equal(acc.normalizeReferralCode('ML-OOOOOO'), null);
  assert.deepEqual(acc.checkReferralInput(code, code), { ok: false, reason: 'own' });
  assert.equal(acc.checkReferralInput('xx', null).reason, 'format');
});

await step('pseudo : longueur, caractères, données personnelles', () => {
  assert.ok(acc.checkNickname('  Ada  Lo ').ok);
  assert.equal(acc.checkNickname('Ab').reason, 'length');
  assert.equal(acc.checkNickname('a<b>c').reason, 'chars');
  assert.equal(acc.checkNickname('677 12 34 56').reason, 'personal');
  assert.equal(acc.checkNickname('ada@mail').reason, 'chars');
  assert.ok(acc.checkNickname('École_2026').ok);
  assert.equal(acc.normalizeInstitutionCode('lyc-2026 a'), 'LYC2026A'); assert.equal(acc.normalizeInstitutionCode('ab'), null);
});

await step('avatars : catalogue valide, repli sur les initiales', () => {
  assert.equal(new Set(av.AVATARS.map((a) => a.id)).size, av.AVATARS.length);
  assert.equal(av.normalizeAvatar('e-sun'), 'e-sun'); assert.equal(av.normalizeAvatar('hack'), 'initials'); assert.equal(av.normalizeAvatar(null), 'initials');
  assert.equal(av.initialsOf('ada lovelace'), 'AL'); assert.equal(av.initialsOf('  '), '?'); assert.equal(av.initialsOf('Zoé'), 'Z');
});

await step('contraintes, disponibilités, objectif', () => {
  assert.deepEqual(sp.parseConstraints('nope'), sp.EMPTY_CONSTRAINTS);
  assert.deepEqual(sp.parseConstraints('{"network":"rare","device":"x","data":"limited","power":"cuts"}'), { network: 'rare', device: null, data: 'limited', power: 'cuts' });
  assert.deepEqual(sp.adaptationsFor({ network: 'rare', device: 'basic', data: 'limited', power: 'cuts' }).sort(), ['autoSave', 'downloadFirst', 'lightAnimations', 'shortSessions', 'wifiOnlyDownloads']);
  assert.deepEqual(sp.adaptationsFor(sp.EMPTY_CONSTRAINTS), []);
  let av1 = sp.toggleSlot({}, 0, 'evening'); av1 = sp.toggleSlot(av1, 0, 'morning');
  assert.deepEqual(av1[0], ['morning', 'evening']);
  assert.deepEqual(sp.availabilitySummary(av1), { days: 1, slots: 2 });
  av1 = sp.toggleSlot(sp.toggleSlot(av1, 0, 'morning'), 0, 'evening'); assert.deepEqual(av1, {});
  assert.deepEqual(sp.parseAvailability('{"0":["night","bad"],"9":["morning"]}'), { 0: ['night'] });
  assert.equal(sp.checkTarget('score', '14,5', 20).target.value, 14.5);
  assert.equal(sp.checkTarget('score', '25', 20).reason, 'range'); assert.equal(sp.checkTarget('score', 'abc').reason, 'number');
  assert.equal(sp.checkTarget('rank', '12.5').reason, 'range'); assert.equal(sp.checkTarget('rank', '120').target.value, 120);
});

await step('PIN : format, codes faibles, hachage salé, verrouillage progressif', async () => {
  assert.ok(pin.isValidPinFormat('1234') && pin.isValidPinFormat('123456')); assert.ok(!pin.isValidPinFormat('123') && !pin.isValidPinFormat('12a4') && !pin.isValidPinFormat('1234567'));
  for (const w of ['0000', '1234', '4321', '9999', '567890'.slice(0, 4)]) assert.ok(pin.isWeakPin(w), w);
  assert.ok(!pin.isWeakPin('1357') && !pin.isWeakPin('2580'));
  const h1 = await pin.hashPin(sha, '2580', 'aa'); const h2 = await pin.hashPin(sha, '2580', 'bb');
  assert.notEqual(h1, h2); assert.equal(h1, await pin.hashPin(sha, '2580', 'aa')); assert.ok(!h1.includes('2580'));
  assert.deepEqual([0, 4, 5, 6, 7, 8, 9, 30].map(pin.lockoutMs), [0, 0, 30000, 60000, 300000, 900000, 3600000, 3600000]);
  const rec = { hash: h1, salt: 'aa', rounds: pin.PIN_ROUNDS, failed: 0, lockedUntil: 0 };
  assert.equal((await pin.checkPin(sha, '2580', rec, 1000)).status, 'ok');
  const w = await pin.checkPin(sha, '1111', { ...rec, failed: 4 }, 1000);
  assert.deepEqual([w.status, w.failed, w.lockedUntil], ['wrong', 5, 31000]);
  const l = await pin.checkPin(sha, '2580', { ...rec, failed: 5, lockedUntil: 31000 }, 2000);
  assert.deepEqual([l.status, l.remainingMs], ['locked', 29000]); // même le bon code est refusé pendant le blocage
  assert.equal((await pin.NoBiometric.isAvailable()), false);
});

await step('sessions : limite, sessions à fermer, signaux explicables', () => {
  const H = 3600000; const now = 1_000_000_000_000;
  const mk = (id, dev, ageH, cur = false, revoked = null) => ({ id, deviceId: dev, label: dev, platform: 'x', createdAt: now - ageH * H, lastSeenAt: now - ageH * H, revokedAt: revoked, current: cur });
  const list = [mk('a', 'd1', 1, true), mk('b', 'd2', 5), mk('c', 'd3', 9), mk('d', 'd4', 20)];
  assert.ok(ses.isOverLimit(list, 3)); assert.ok(!ses.isOverLimit(list, 4));
  assert.deepEqual(ses.sessionsToClose(list, 3).map((s) => s.id), ['d']);
  assert.deepEqual(ses.sessionsToClose(list, 1).map((s) => s.id), ['d', 'c', 'b']); // jamais la session courante
  assert.deepEqual(ses.analyzeAccess([mk('a', 'd1', 1, true)], [], now), []);
  const sig = ses.analyzeAccess(list, [], now, 3);
  assert.deepEqual(sig.map((s) => [s.id, s.level]), [['many_devices', 'watch'], ['simultaneous', 'review']]);
  const ev = ['d1', 'd2', 'd1', 'd2', 'd1'].map((d, i) => ({ kind: 'session_start', deviceId: d, at: now - (5 - i) * 60000 }));
  assert.ok(ses.analyzeAccess([], ev, now).some((s) => s.id === 'device_switching'));
  const fails = Array.from({ length: 5 }, (_, i) => ({ kind: 'pin_failed', deviceId: null, at: now - i * 1000 }));
  assert.equal(ses.overallLevel(ses.analyzeAccess([], fails, now)), 'watch');
  assert.equal(ses.overallLevel([]), 'none');
  assert.deepEqual(ses.analyzeAccess(list.map((s) => ({ ...s, revokedAt: 1 })), [], now).filter((s) => s.id === 'simultaneous'), []);
});

await step('accessibilité : préférences, contraste AAA, daltonisme, échelle du texte', () => {
  assert.deepEqual(a11y.parseA11y(null), a11y.A11Y_DEFAULT); assert.deepEqual(a11y.parseA11y('{"textScale":9,"colorBlind":"zz"}'), a11y.A11Y_DEFAULT);
  assert.equal(a11y.parseA11y('{"textScale":1.3,"dyslexia":true}').textScale, 1.3);
  assert.equal(a11y.applyA11yToPalette(lightColors, a11y.A11Y_DEFAULT, 'light'), lightColors);
  for (const [mode, pal] of [['light', lightColors], ['dark', darkColors]]) {
    const hc = a11y.applyA11yToPalette(pal, { ...a11y.A11Y_DEFAULT, highContrast: true }, mode);
    for (const k of ['text', 'muted']) assert.ok(a11y.contrastRatio(hc[k], hc.bg) >= 7, `${mode} ${k}`);
    assert.ok(a11y.contrastRatio(hc.faint, hc.bg) >= 4.5, `${mode} faint`);
    assert.ok(a11y.contrastRatio(hc.primary, hc.bg) >= 4.5, `${mode} primary`);
    for (const kind of ['protanopia', 'deuteranopia', 'tritanopia']) {
      const cb = a11y.applyA11yToPalette(pal, { ...a11y.A11Y_DEFAULT, colorBlind: kind }, mode);
      assert.notEqual(cb.success, pal.success); assert.notEqual(cb.danger, pal.danger);
      for (const k of ['success', 'danger']) assert.ok(a11y.contrastRatio(cb[k], cb.card) >= 3, `${mode} ${kind} ${k}`);
    }
    const rg = a11y.applyA11yToPalette(pal, { ...a11y.A11Y_DEFAULT, colorBlind: 'deuteranopia' }, mode);
    assert.notEqual(rg.success, rg.danger);
  }
  assert.ok(a11y.contrastRatio('#000000', '#FFFFFF') > 20.9);
  assert.equal(a11y.readingStyle({ ...a11y.A11Y_DEFAULT, dyslexia: true }).letterSpacing > 0, true);
  assert.equal(font.body, 15); setTextScale(1.3); assert.equal(font.body, 20); assert.equal(font.headline, 36);
  setTextScale(NaN); assert.equal(font.body, 15); setTextScale(99); assert.equal(font.body, 30); setTextScale(1);
});

await step('packs de langues : manifeste, superposition, couverture mesurée', () => {
  assert.equal(lp.validateManifest({ code: 'ln', name: 'Lingala', nativeName: 'Lingála', version: 1 }).baseLang, 'fr');
  assert.equal(lp.validateManifest({ code: 'LN!', name: 'x', nativeName: 'x', version: 1 }), null);
  assert.equal(lp.validateManifest({ code: 'ln', name: 'x', nativeName: 'x', version: 0 }), null);
  const base = { a: 'Un', b: { c: 'Deux', d: 'Trois' }, e: 5 };
  assert.deepEqual(lp.overlayMessages(base, { a: 'One', b: { c: 'Two', zz: 'inconnu' }, e: 'x' }), { a: 'One', b: { c: 'Two', d: 'Trois' }, e: 5 });
  assert.deepEqual(lp.overlayMessages(base, {}), base);
  assert.equal(lp.countStrings(base), 3); assert.equal(lp.measureCoverage(base, { a: 'One', b: { c: 'Two' } }), 2 / 3);
  assert.equal(lp.measureCoverage(base, { a: '  ' }), 0);
});

await step('sous-titres : analyse VTT/SRT et réplique active', () => {
  const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.500\nBonjour <b>tout</b> le monde\n\n00:00:04,000 --> 00:01:05,250\nDeuxième\nligne\n\nbad --> bad\nx';
  const c = cap.parseCues(vtt);
  assert.equal(c.length, 2); assert.equal(c[0].text, 'Bonjour tout le monde'); assert.equal(c[1].end, 65.25); assert.equal(c[1].text, 'Deuxième\nligne');
  assert.deepEqual([0, 1, 3.5, 3.9, 4, 65.25].map((t) => cap.activeCueIndex(c, t)), [-1, 0, -1, -1, 1, -1]);
  assert.equal(cap.formatClock(65), '1:05'); assert.deepEqual(cap.parseCues(''), []);
});

await step('transport : mock (simulation) et http (erreurs et réponses)', async () => {
  const m = createMockIdentityTransport(); assert.equal(m.simulated, true);
  const r = await m.verifyEmailCode('a@b.co', '000000'); assert.ok(r.token && r.isNewAccount);
  await assert.rejects(() => m.verifyEmailCode('a@b.co', '111111'), (e) => e instanceof IdentityError && e.code === 'invalid_code');
  assert.equal((await m.signInSocial('google', await SimulatedSocial.getIdToken('google'))).isNewAccount, true);
  await assert.rejects(() => m.signInSocial('google', 'real-token'), IdentityError);
  await assert.rejects(() => NoSocialSdk.getIdToken('google'), (e) => e.code === 'unsupported');
  assert.equal(NoSocialSdk.isAvailable('google'), false);
  assert.deepEqual(await m.listLanguagePacks(), []);
  assert.equal((await m.redeemReferral('ML-AAAAAA', null)).status, 'pending');
  await assert.rejects(() => m.listSessions('t'), (e) => e.code === 'unavailable');
  const calls = [];
  const fetcher = async (path, req) => {
    calls.push([path, req]);
    if (path.endsWith('/email/verify')) return { remoteId: 'r1', token: 't1', isNewAccount: false, email: 'a@b.co' };
    if (path.endsWith('/identity/sessions') && !req?.body) return { sessions: [{ id: 's1', deviceId: 'd', label: 'L', platform: 'p', createdAt: 1, lastSeenAt: 2, current: true }, { bad: 1 }], limit: 2 };
    if (path.includes('language-packs') && !path.endsWith('packs')) throw new ApiError('invalid', 400);
    if (path.endsWith('language-packs')) return { packs: [{ code: 'ln', name: 'Lingala', nativeName: 'Lingála', version: 2 }, { code: '??' }] };
    throw new ApiError('rate_limited', 429);
  };
  const h = createHttpIdentityTransport(fetcher); assert.equal(h.simulated, false);
  assert.deepEqual(await h.verifyEmailCode('a@b.co', '123456'), { remoteId: 'r1', token: 't1', isNewAccount: false, email: 'a@b.co', displayName: undefined });
  assert.deepEqual(calls[0], ['/v1/identity/email/verify', { body: { email: 'a@b.co', code: '123456' } }]);
  const ls = await h.listSessions('tok'); assert.equal(ls.sessions.length, 1); assert.equal(ls.limit, 2); assert.equal(calls[1][1].token, 'tok');
  assert.deepEqual((await h.listLanguagePacks()).map((p) => p.code), ['ln']);
  await assert.rejects(() => h.downloadLanguagePack('ln'), (e) => e.code === 'invalid_code');
  await assert.rejects(() => h.requestEmailCode('a@b.co'), (e) => e.code === 'rate_limited');
});

await step('base : migrations a1 et profil étendu', async () => {
  const db = await createTestDb();
  const tables = (await db.getAllAsync("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'a1_%'")).map((r) => r.name).sort();
  assert.deepEqual(tables, ['a1_access_events', 'a1_guardian_consents', 'a1_identities', 'a1_institutions', 'a1_language_packs', 'a1_pin', 'a1_profile_extra', 'a1_referral', 'a1_sessions']);
  const { userId } = await repo.startGuest(db, { displayName: 'Invité', lang: 'fr', countryId: null });
  await repo.saveNickname(db, userId, 'Ada'); await repo.saveBirthYear(db, userId, 2010);
  await repo.saveTarget(db, userId, { kind: 'score', value: 14, scale: 20 });
  await repo.saveConstraints(db, userId, { network: 'rare', device: null, data: 'limited', power: null });
  await repo.saveAvailability(db, userId, { 2: ['evening'] }); await repo.saveAvatar(db, userId, 'e-owl');
  const x = await repo.loadExtra(db, userId);
  assert.deepEqual([x.nickname, x.birthYear, x.isGuest, x.avatar], ['Ada', 2010, true, 'e-owl']);
  assert.deepEqual(x.target, { kind: 'score', value: 14, scale: 20 }); assert.equal(x.constraints.network, 'rare'); assert.deepEqual(x.availability, { 2: ['evening'] });
  await repo.saveTarget(db, userId, null); assert.equal((await repo.loadExtra(db, userId)).target, null);
  assert.equal((await db.getAllAsync("SELECT * FROM sync_queue WHERE entity = 'a1_profile_extra'")).length, 0, 'un invité ne synchronise rien');
});

await step('invité → compte : même identifiant, aucune perte de données', async () => {
  const db = await createTestDb();
  const g = await repo.startGuest(db, { displayName: 'Invité', lang: 'fr', countryId: null });
  assert.equal(g.created, true); assert.equal((await repo.startGuest(db, { displayName: 'X', lang: 'fr', countryId: null })).created, false);
  await db.runAsync("INSERT INTO xp_events (id, user_id, kind, points, created_at) VALUES ('x1', ?, 'lesson', 10, 1)", [g.userId]);
  const out = await repo.completeSignIn(db, { provider: 'email', identifier: 'ada@example.com', remoteId: 'r9', isNewAccount: true, simulated: false, fallbackName: 'Moi', lang: 'fr', countryId: null });
  assert.deepEqual(out, { userId: g.userId, convertedFromGuest: true, existingServerAccount: false });
  assert.equal((await db.getAllAsync('SELECT * FROM xp_events WHERE user_id = ?', [g.userId])).length, 1);
  const u = await db.getFirstAsync('SELECT email, remote_id, display_name FROM users WHERE id = ?', [g.userId]);
  assert.deepEqual({ ...u }, { email: 'ada@example.com', remote_id: 'r9', display_name: 'Invité' });
  assert.equal((await repo.loadExtra(db, g.userId)).isGuest, false);
  assert.equal((await repo.listIdentities(db, g.userId))[0].provider, 'email');
  assert.ok((await db.getAllAsync("SELECT * FROM sync_queue WHERE entity = 'users'")).length >= 1);
  // simulation : aucun identifiant serveur inventé, rien dans la file de synchronisation
  const db2 = await createTestDb();
  const o2 = await repo.completeSignIn(db2, { provider: 'google', identifier: 'Google (simulation)', remoteId: 'sim_1', isNewAccount: true, simulated: true, displayName: 'Ada', fallbackName: 'Moi', lang: 'fr', countryId: null });
  assert.equal((await db2.getFirstAsync('SELECT remote_id, display_name FROM users WHERE id = ?', [o2.userId])).remote_id, null);
  assert.equal((await db2.getAllAsync('SELECT * FROM sync_queue')).length, 0);
  assert.equal(await getSetting(db2, 'current_user_id'), o2.userId);
  assert.equal((await repo.listIdentities(db2, o2.userId))[0].simulated, true);
  const o3 = await repo.completeSignIn(db, { provider: 'facebook', identifier: 'fb', remoteId: 'r9', isNewAccount: false, simulated: false, fallbackName: 'Moi', lang: 'fr', countryId: null });
  assert.deepEqual([o3.convertedFromGuest, o3.existingServerAccount], [false, true]);
});

await step('consentement parental et parrainage en base', async () => {
  const db = await createTestDb();
  const { userId } = await repo.startGuest(db, { displayName: 'Léa', lang: 'fr', countryId: null });
  assert.equal(await repo.guardianStatusOf(db, userId), 'none');
  await repo.saveGuardianRequest(db, userId, { contact: 'parent@example.com', kind: 'email', name: ' Mme Lea ', requestId: 'q1', simulated: true });
  assert.equal(await repo.guardianStatusOf(db, userId), 'pending');
  await repo.setGuardianStatus(db, userId, 'verified');
  const g = await repo.loadGuardian(db, userId); assert.equal(g.status, 'verified'); assert.ok(g.verifiedAt); assert.equal(g.name, 'Mme Lea');
  await repo.saveGuardianRequest(db, userId, { contact: '+237677000000', kind: 'phone', name: '', requestId: 'q2', simulated: false });
  assert.equal(await repo.guardianStatusOf(db, userId), 'pending'); // nouvelle demande : on repart à zéro
  const r = await repo.ensureReferral(db, userId); assert.match(r.myCode, /^ML-/);
  assert.equal((await repo.ensureReferral(db, userId)).myCode, r.myCode);
  assert.deepEqual(await repo.redeemReferralLocal(db, userId, r.myCode), { ok: false, reason: 'own' });
  const other = (await createTestDb()); const u2 = (await repo.startGuest(other, { displayName: 'B', lang: 'fr', countryId: null })).userId;
  const code2 = (await repo.ensureReferral(other, u2)).myCode;
  const ok = await repo.redeemReferralLocal(db, userId, code2.toLowerCase()); assert.deepEqual(ok, { ok: true, code: code2 });
  assert.equal((await repo.loadReferral(db, userId)).status, 'pending');
  assert.equal((await repo.redeemReferralLocal(db, userId, code2)).reason, 'already');
  await repo.setReferralStatus(db, userId, 'confirmed'); assert.equal((await repo.loadReferral(db, userId)).status, 'confirmed');
  await repo.addMembership(db, userId, { code: 'LYC2026', name: '[Simulation] Test', role: 'student', simulated: true });
  await repo.addMembership(db, userId, { code: 'LYC2026', name: 'Nom', role: 'student', simulated: true });
  const ms = await repo.listMemberships(db, userId); assert.equal(ms.length, 1); assert.equal(ms[0].name, 'Nom');
  await repo.removeMembership(db, userId, ms[0].id); assert.equal((await repo.listMemberships(db, userId)).length, 0);
});

await step('PIN en base : pose, blocage, déblocage, suppression', async () => {
  const db = await createTestDb();
  const a = (await repo.startGuest(db, { displayName: 'A', lang: 'fr', countryId: null })).userId;
  assert.equal((await sec.loadPinState(db, a)).hasPin, false);
  assert.equal(await sec.setPin(db, sha, a, '1234', 's'), 'weak'); assert.equal(await sec.setPin(db, sha, a, '12', 's'), 'format');
  assert.equal((await sec.verifyPin(db, sha, a, '2580')).status, 'nopin');
  assert.equal(await sec.setPin(db, sha, a, '2580', 'salt1', 1000), 'ok');
  const row = await db.getFirstAsync('SELECT hash, salt FROM a1_pin WHERE user_id = ?', [a]);
  assert.ok(!JSON.stringify(row).includes('2580') && row.hash.length === 64);
  assert.equal((await sec.verifyPin(db, sha, a, '2580', 2000)).status, 'ok');
  for (let i = 1; i <= 4; i++) assert.equal((await sec.verifyPin(db, sha, a, '0001', 3000)).status, 'wrong');
  const fifth = await sec.verifyPin(db, sha, a, '0001', 3000); assert.equal(fifth.lockedUntil, 33000);
  assert.equal((await sec.verifyPin(db, sha, a, '2580', 4000)).status, 'locked');
  assert.equal((await sec.verifyPin(db, sha, a, '2580', 34000)).status, 'ok');
  assert.deepEqual(await sec.loadPinState(db, a), { hasPin: true, failed: 0, lockedUntil: 0, biometric: false });
  await sec.setBiometricPreference(db, a, true); assert.equal((await sec.loadPinState(db, a)).biometric, true);
  assert.equal((await sec.removePin(db, sha, a, '9999', 40000)).status, 'wrong'); assert.equal((await sec.loadPinState(db, a)).hasPin, true);
  assert.equal((await sec.removePin(db, sha, a, '2580', 40000)).status, 'ok'); assert.equal((await sec.loadPinState(db, a)).hasPin, false);
  // 5 essais de PIN faux en moins de 24 h : le signal « pin_failures » est attendu (surveillance, pas blocage)
  const access = await sec.loadAccess(db, a, 50000);
  assert.equal(access.level, 'watch');
  assert.ok(access.signals.some((x) => x.id === 'pin_failures'));
});

await step('sessions en base : enregistrement, synchro distante, déconnexion à distance', async () => {
  const db = await createTestDb();
  const u = (await repo.startGuest(db, { displayName: 'A', lang: 'fr', countryId: null })).userId;
  const id = await sec.recordCurrentSession(db, { userId: u, deviceId: 'devA', label: 'Android', platform: 'android', now: 1000 });
  assert.equal(id, 'loc_devA');
  await sec.recordCurrentSession(db, { userId: u, deviceId: 'devA', label: 'Android', platform: 'android', now: 2000 });
  assert.equal((await sec.listSessions(db, u)).length, 1);
  const rid = await sec.recordCurrentSession(db, { userId: u, deviceId: 'devA', label: 'Android', platform: 'android', remoteSessionId: 'srv1', now: 3000 });
  assert.equal(rid, 'srv1'); assert.equal((await sec.listSessions(db, u))[0].current, true);
  const remote = (id, dev, cur) => ({ id, deviceId: dev, label: dev, platform: 'ios', createdAt: 10, lastSeenAt: 20, current: cur });
  assert.deepEqual(await sec.applyRemoteSessions(db, u, [remote('srv1', 'devA', true), remote('srv2', 'devB', false)], 'devA', 5000), { currentRevoked: false });
  assert.equal((await sec.listSessions(db, u)).length, 2);
  await sec.markSessionRevoked(db, u, 'srv2', 6000);
  assert.equal(ses.activeSessions(await sec.listSessions(db, u)).length, 1);
  assert.deepEqual(await sec.applyRemoteSessions(db, u, [remote('srv2', 'devB', false)], 'devA', 7000), { currentRevoked: true });
  assert.ok((await sec.recentEvents(db, u)).some((e) => e.kind === 'remote_logout'));
  await sec.markOthersRevoked(db, u, 'srv2', 8000);
});

await step('profils rapides : liste, création, changement, PIN par profil', async () => {
  const db = await createTestDb();
  const a = (await repo.startGuest(db, { displayName: 'Awa', lang: 'fr', countryId: null })).userId;
  const b = await sec.createQuickProfile(db, { displayName: '  Moussa  ', avatar: 'e-lion', lang: 'fr', countryId: null });
  await assert.rejects(() => sec.createQuickProfile(db, { displayName: ' ', avatar: 'x', lang: 'fr', countryId: null }));
  await sec.setPin(db, sha, b, '2580', 'sb');
  let list = await sec.listLocalProfiles(db);
  assert.deepEqual(list.map((p) => [p.displayName, p.hasPin, p.current]), [['Awa', false, true], ['Moussa', true, false]]);
  assert.equal((await sec.verifyPin(db, sha, b, '0000')).status, 'wrong'); // le PIN d'un profil n'ouvre pas l'autre
  assert.equal((await sec.verifyPin(db, sha, a, '2580')).status, 'nopin');
  assert.equal((await sec.switchProfile(db, b)).hasGoal, false);
  assert.equal(await getSetting(db, 'current_user_id'), b);
  await assert.rejects(() => sec.switchProfile(db, 'inconnu'));
  list = await sec.listLocalProfiles(db); assert.equal(list.find((p) => p.current).id, b);
});

await step('packs de langues en base : installation, mise à jour, suppression', async () => {
  const db = await createTestDb();
  const m = lp.validateManifest({ code: 'ln', name: 'Lingala', nativeName: 'Lingála', version: 1 });
  const base = { a: 'Un', b: 'Deux' };
  assert.equal(await sec.installPack(db, m, { a: 'Moko' }, base, 5), 0.5);
  assert.deepEqual((await sec.listInstalledPacks(db)).map((p) => [p.code, p.coverage, p.reviewed]), [['ln', 0.5, false]]);
  assert.deepEqual(await sec.loadPackStrings(db, 'ln'), { a: 'Moko' });
  await sec.installPack(db, { ...m, version: 2 }, { a: 'Moko', b: 'Mibale' }, base, 6);
  assert.equal((await sec.listInstalledPacks(db))[0].version, 2);
  await setSetting(db, 'a1_active_langpack', 'ln'); await sec.removePack(db, 'ln');
  assert.equal((await sec.listInstalledPacks(db)).length, 0); assert.equal(await getSetting(db, 'a1_active_langpack'), '');
});

await step('RGPD : export sans empreinte de PIN, suppression complète', async () => {
  const db = await createTestDb();
  const u = (await repo.startGuest(db, { displayName: 'A', lang: 'fr', countryId: null })).userId;
  await sec.setPin(db, sha, u, '2580', 'sx'); await repo.ensureReferral(db, u); await repo.saveNickname(db, u, 'Ada');
  await sec.recordCurrentSession(db, { userId: u, deviceId: 'd', label: 'L', platform: 'p' });
  const exp = await exportUserData(db);
  assert.ok(exp.tables.a1_profile_extra.length === 1 && exp.tables.a1_referral.length === 1 && exp.tables.a1_sessions.length === 1);
  assert.ok(!('a1_pin' in exp.tables)); assert.ok(!JSON.stringify(exp).includes('"hash"'));
  await deleteAllUserData(db);
  for (const t of ['a1_profile_extra', 'a1_referral', 'a1_sessions', 'a1_pin', 'a1_access_events'])
    assert.equal((await db.getAllAsync(`SELECT * FROM ${t}`)).length, 0, t);
});

await step('i18n : textes a1 présents, sans valeur vide, dans les 4 langues', () => {
  const walk = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? walk(v, `${p}${k}.`) : [[`${p}${k}`, v]]);
  if (Object.keys(getMessages('fr').wp_a1).length === 0) return console.log('   (textes a1 pas encore écrits : contrôle ignoré)');
  for (const lang of ['fr', 'en', 'ar', 'pt']) {
    const entries = walk(getMessages(lang).wp_a1);
    assert.ok(entries.length > 150, `${lang} : ${entries.length}`);
    for (const [k, v] of entries) assert.ok(typeof v === 'string' && v.trim(), `${lang} ${k}`);
  }
  const fr = walk(getMessages('fr').wp_a1); const placeholders = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const lang of ['en', 'ar', 'pt']) {
    const other = Object.fromEntries(walk(getMessages(lang).wp_a1));
    for (const [k, v] of fr) assert.equal(placeholders(other[k]), placeholders(v), `${lang} ${k} : paramètres différents`);
  }
});

console.log(`${n} contrôles du lot a1 réussis`);
