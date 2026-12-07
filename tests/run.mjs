// Tests de la logique pure. Lancer : node --experimental-strip-types tests/run.mjs
import assert from 'node:assert/strict';
import { normalizePhone, maskPhone, isValidOtp, cooldownLeft } from '../features/auth/phone.ts';
import { createHttpAuthTransport, AuthError } from '../features/auth/transport.ts';
import { parseConsents, applyConsent, hasAcceptedLegal, isGranted, LEGAL_VERSION } from '../features/privacy/consents.ts';
import { editionPhase, pickCurrentEdition, upcomingDeadlines, reminderDates, formatAmount, addDays, daysBetween, isDay } from '../features/catalog/deadlines.ts';
import { cleanDiplomas, parseDiplomas, isEducationLevel } from '../features/profile/rules.ts';

let n = 0;
const test = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };

await test('téléphone : national, international, doublon d’indicatif', () => {
  assert.equal(normalizePhone('677 12 34 56', '237'), '+237677123456');
  assert.equal(normalizePhone('0677123456', '+237'), '+237677123456');
  assert.equal(normalizePhone('+237 677-123-456', '225'), '+237677123456');
  assert.equal(normalizePhone('00237677123456', '225'), '+237677123456');
  assert.equal(normalizePhone('237677123456', '237'), '+237677123456');
  assert.equal(normalizePhone('12', '237'), null);
  assert.equal(normalizePhone('', '237'), null);
  assert.equal(normalizePhone('abc', '237'), null);
  assert.equal(normalizePhone('677123456', ''), null);
});
await test('téléphone : masque, OTP, délai', () => {
  assert.equal(maskPhone('+237677123456'), '+237••••456');
  assert.ok(isValidOtp('123456'));
  assert.ok(!isValidOtp('12345'));
  assert.ok(!isValidOtp('12345a'));
  assert.equal(cooldownLeft(null, 1000), 0);
  assert.equal(cooldownLeft(0, 20000), 40);
  assert.equal(cooldownLeft(0, 90000), 0);
});
await test('consentements', () => {
  assert.deepEqual(parseConsents(null), {});
  assert.deepEqual(parseConsents('pas du json'), {});
  let m = applyConsent({}, 'terms', true, 1);
  m = applyConsent(m, 'privacy', true, 2);
  assert.ok(hasAcceptedLegal(m));
  assert.ok(!isGranted(m, 'ai'));
  assert.equal(applyConsent(m, 'terms', false, 3), m, 'CGU non retirables');
  m = applyConsent(m, 'ai', true, 4);
  assert.ok(isGranted(m, 'ai'));
  m = applyConsent(m, 'ai', false, 5);
  assert.ok(!isGranted(m, 'ai'));
  assert.ok(!hasAcceptedLegal({ ...m, terms: { granted: true, version: 'ancienne', at: 1 } }));
  assert.deepEqual(parseConsents(JSON.stringify(m)), m);
  assert.equal(m.terms.version, LEGAL_VERSION);
});
await test('profil : diplômes et niveaux', () => {
  assert.deepEqual(cleanDiplomas([' Bac  C ', 'bac c', '', 'Licence']), ['Bac C', 'Licence']);
  assert.equal(cleanDiplomas(Array.from({ length: 30 }, (_, i) => `d${i}`)).length, 10);
  assert.deepEqual(parseDiplomas('["A","A",3]'), ['A']);
  assert.deepEqual(parseDiplomas('xx'), []);
  assert.ok(isEducationLevel('bac'));
  assert.ok(!isEducationLevel('cm2'));
  assert.ok(!isEducationLevel(null));
});
await test('transport HTTP : succès et erreurs', async () => {
  const mk = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });
  const ok = createHttpAuthTransport('https://api.test/', mk(200, { retryAfterSec: 45 }));
  assert.deepEqual(await ok.requestOtp('+237677123456', 'sms'), { retryAfterSec: 45 });
  const v = createHttpAuthTransport('https://api.test', mk(200, { remoteId: 'r1', token: 't', isNewAccount: true }));
  assert.deepEqual(await v.verifyOtp('+237677123456', '123456'), { remoteId: 'r1', token: 't', isNewAccount: true });
  const expectCode = async (fn, code) => { try { await fn(); assert.fail('aurait dû échouer'); } catch (e) { assert.ok(e instanceof AuthError); assert.equal(e.code, code); } };
  await expectCode(() => createHttpAuthTransport('x', mk(429, {})).requestOtp('p', 'sms'), 'rate_limited');
  await expectCode(() => createHttpAuthTransport('x', mk(401, {})).verifyOtp('p', '1'), 'invalid_code');
  await expectCode(() => createHttpAuthTransport('x', mk(503, {})).verifyOtp('p', '1'), 'unavailable');
  await expectCode(() => createHttpAuthTransport('x', mk(200, { nope: 1 })).verifyOtp('p', '1'), 'unknown');
  await expectCode(() => createHttpAuthTransport('x', async () => { throw new Error('offline'); }).requestOtp('p', 'sms'), 'network');
});
await test('catalogue : phases d’inscription', () => {
  const T = '2027-02-10';
  const ed = (o, c, x) => ({ year: 2027, registrationOpen: o, registrationClose: c, examDate: x });
  assert.equal(editionPhase(ed(null, null, null), T), 'unknown');
  assert.equal(editionPhase(ed('2027-03-01', '2027-04-01', '2027-05-01'), T), 'upcoming');
  assert.equal(editionPhase(ed('2027-02-01', '2027-03-31', '2027-05-01'), T), 'open');
  assert.equal(editionPhase(ed('2027-02-01', '2027-02-14', '2027-05-01'), T), 'closing_soon');
  assert.equal(editionPhase(ed('2027-02-01', '2027-02-10', '2027-05-01'), T), 'closing_soon');
  assert.equal(editionPhase(ed('2027-01-01', '2027-02-09', '2027-05-01'), T), 'closed');
  assert.equal(editionPhase(ed('2027-01-01', '2027-02-09', '2027-02-09'), T), 'passed');
  assert.equal(editionPhase(ed(null, '2027-04-01', null), T), 'open');
  assert.equal(editionPhase(ed(null, null, '2027-05-01'), T), 'unknown');
  assert.equal(editionPhase(ed('pas une date', null, null), T), 'unknown');
  assert.ok(!isDay('2027-02-30'));
  assert.equal(daysBetween('2027-02-28', '2027-03-01'), 1);
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
});
await test('catalogue : session courante et échéances', () => {
  const T = '2027-02-10';
  const e26 = { year: 2026, registrationOpen: '2026-01-01', registrationClose: '2026-02-01', examDate: '2026-04-01' };
  const e27 = { year: 2027, registrationOpen: '2027-02-01', registrationClose: '2027-03-01', examDate: '2027-05-01' };
  const e28 = { year: 2028, registrationOpen: '2028-02-01', registrationClose: '2028-03-01', examDate: '2028-05-01' };
  assert.equal(pickCurrentEdition([e26, e27, e28], T).year, 2027);
  assert.equal(pickCurrentEdition([e26], T).year, 2026);
  assert.equal(pickCurrentEdition([], T), null);
  const d = upcomingDeadlines([{ examId: 'a', editions: [e26, e27] }, { examId: 'b', editions: [] }], T, 60);
  assert.deepEqual(d.map((x) => [x.kind, x.daysLeft]), [['registration_close', 19]]);
  const wide = upcomingDeadlines([{ examId: 'a', editions: [e27] }], T, 100);
  assert.deepEqual(wide.map((x) => x.kind), ['registration_close', 'exam']);
  assert.deepEqual(reminderDates('2027-02-12', T).map((r) => r.offset), [1, 0]);
  assert.equal(reminderDates('n/a', T).length, 0);
});
await test('catalogue : montants', () => {
  assert.equal(formatAmount(5000, 'XAF'), '5\u00a0000\u00a0XAF');
  assert.equal(formatAmount(1234567), '1\u00a0234\u00a0567');
  assert.equal(formatAmount(12.5, 'EUR'), '12,50\u00a0EUR');
  assert.equal(formatAmount(null, 'XAF'), null);
});
console.log(`\n${n} groupes de tests réussis`);
