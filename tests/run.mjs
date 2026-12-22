// Tests de la logique pure. Lancer : node --experimental-strip-types tests/run.mjs
import assert from 'node:assert/strict';
import { normalizePhone, maskPhone, isValidOtp, cooldownLeft } from '../features/auth/phone.ts';
import { createHttpAuthTransport, AuthError } from '../features/auth/transport.ts';
import { parseConsents, applyConsent, hasAcceptedLegal, isGranted, LEGAL_VERSION } from '../features/privacy/consents.ts';
import { editionPhase, pickCurrentEdition, upcomingDeadlines, reminderDates, formatAmount, addDays, daysBetween, isDay } from '../features/catalog/deadlines.ts';
import { parseMath, mathToUnicode } from '../features/content/math.ts';
import { parseInline, parseRichText } from '../features/content/richtext.ts';
import { parseAnswerKey, toGradable, toUserAnswer } from '../features/content/questions.ts';
import { gradeQuestion } from '../features/scoring/grading.ts';
import { onWrongAnswer, onReview, isDue } from '../features/notebook/schedule.ts';
import { difficultyRange, parseBand, parseCount, shuffle, pickRandom, suggestedDurationSec, remainingSec, formatClock, summarizeSession } from '../features/practice/session.ts';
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
await test('maths : rendu Unicode', () => {
  const u = mathToUnicode;
  assert.equal(u('x^2'), 'x²');
  assert.equal(u('x^{n+1}'), 'xⁿ⁺¹');
  assert.equal(u('e^{-x}'), 'e⁻ˣ');
  assert.equal(u('\\alpha_1'), 'α₁');
  assert.equal(u('\\frac{a+b}{2}'), '(a+b)/2');
  assert.equal(u('\\frac{1}{2}'), '1/2');
  assert.equal(u('\\sqrt{x^2+1}'), '√(x²+1)');
  assert.equal(u('\\sqrt{2}'), '√2');
  assert.equal(u('\\sqrt[3]{x}'), '³√x');
  assert.equal(u('\\Delta = b^2 - 4ac'), 'Δ = b² - 4ac');
  assert.equal(u('x \\leq 3 \\Rightarrow y'), 'x ≤ 3 ⇒ y');
  assert.equal(u('x^{abc}'), 'x^(abc)');
  assert.equal(u('\\text{cas favorables}'), 'cas favorables');
  assert.equal(u('\\inconnu'), 'inconnu');
  assert.equal(u('{{{{'), '');
  assert.equal(u('a}b'), 'ab');
  assert.equal(u('\\frac{1}'), '1/');
  assert.ok(parseMath('\\frac{\\frac{1}{2}}{3}').length === 1);
});
await test('texte riche : blocs et formules', () => {
  const b = parseRichText('# Titre\n\nUn **mot** et $x^2$.\nSuite.\n\n- un\n- deux $\\pi$\n\n> Retenir\n\n$$\\frac{a}{b}$$\n\n$$\nx = 1\n$$\n## Fin');
  assert.deepEqual(b.map((x) => x.t), ['h', 'p', 'ul', 'note', 'math', 'math', 'h']);
  assert.equal(b[2].items.length, 2);
  assert.equal(b[2].items[1][1].v, 'π');
  const p = b[1].v;
  assert.deepEqual(p.map((x) => x.t), ['text', 'text', 'text', 'math', 'text']);
  assert.equal(p[1].bold, true);
  assert.equal(p[3].v, 'x²');
  assert.equal(p[4].v, '. Suite.');
  const money = parseInline('Prix : 5 000 \\$ et $a$');
  assert.equal(money[0].v, 'Prix : 5 000 $ et ');
  assert.equal(money[1].v, 'a');
  assert.equal(parseInline('un $ seul')[0].v, 'un $ seul');
  assert.deepEqual(parseRichText(''), []);
});
await test('questions : correction depuis les données affichées', () => {
  const q = {
    id: 'q1', topicId: 't', kind: 'single', statement: '', explanation: '', points: 1, difficulty: 1,
    choices: [{ id: 'a', label: 'A', correct: false }, { id: 'b', label: 'B', correct: true }], answerKey: null, reviewed: false,
  };
  const opts = { negativeMarking: 0.25, partialCredit: true };
  assert.equal(gradeQuestion(toGradable(q), toUserAnswer(q, { picked: ['b'], text: '' }), opts).status, 'correct');
  assert.equal(gradeQuestion(toGradable(q), toUserAnswer(q, { picked: ['a'], text: '' }), opts).status, 'wrong');
  assert.equal(gradeQuestion(toGradable(q), toUserAnswer(q, { picked: [], text: '' }), opts).status, 'blank');
  const n = { ...q, kind: 'numeric', choices: [], answerKey: parseAnswerKey('{"numeric":28.27,"tolerance":0.01}') };
  assert.equal(gradeQuestion(toGradable(n), toUserAnswer(n, { picked: [], text: '28,27' }), opts).status, 'correct');
  assert.equal(gradeQuestion(toGradable(n), toUserAnswer(n, { picked: [], text: '28' }), opts).status, 'wrong');
  assert.equal(toUserAnswer(n, { picked: [], text: 'abc' }), null);
  assert.equal(parseAnswerKey('pas json'), null);
  assert.deepEqual(parseAnswerKey('{"accepted":["Dakar",3]}'), { accepted: ['Dakar'] });
});
await test('carnet d’erreurs : répétition espacée', () => {
  const T = 1_000_000_000_000, DAY = 86400000;
  let s = onWrongAnswer(null, T);
  assert.equal(s.wrongCount, 1);
  assert.equal(s.dueAt, T + DAY);
  assert.ok(!isDue(s, T) && isDue(s, T + DAY));
  s = onReview(s, true, T + DAY);
  assert.equal(s.reps, 1); assert.equal(s.intervalDays, 1);
  s = onReview(s, true, T + 2 * DAY);
  assert.equal(s.intervalDays, 6);
  s = onReview(s, true, T + 8 * DAY);
  assert.ok(s.intervalDays >= 14 && !s.mastered);
  s = onReview(s, true, T + 30 * DAY);
  assert.ok(s.mastered && !isDue(s, T + 9999 * DAY));
  const again = onWrongAnswer(s, T + 40 * DAY);
  assert.equal(again.wrongCount, 2); assert.ok(!again.mastered); assert.equal(again.reps, 0);
  const failed = onReview(onReview(onWrongAnswer(null, T), true, T), false, T);
  assert.equal(failed.intervalDays, 1); assert.equal(failed.reps, 0); assert.equal(failed.wrongCount, 2);
});
await test('séance d’exercices : tirage, durée, bilan', () => {
  assert.deepEqual(difficultyRange('easy'), [1, 2]);
  assert.deepEqual(difficultyRange('medium'), [3, 3]);
  assert.deepEqual(difficultyRange('hard'), [4, 5]);
  assert.deepEqual(difficultyRange('all'), [1, 5]);
  assert.equal(parseBand('hard'), 'hard');
  assert.equal(parseBand('nimporte'), 'all');
  assert.equal(parseBand(undefined), 'all');
  assert.equal(parseCount('15'), 15);
  assert.equal(parseCount('0'), 10);
  assert.equal(parseCount('abc'), 10);
  assert.equal(parseCount('999', 7), 7);

  // mélange : mêmes éléments, aléatoire contrôlé, entrée non modifiée
  const src = [1, 2, 3, 4, 5, 6];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mixed = shuffle(src, rand);
  assert.deepEqual([...mixed].sort(), src);
  assert.deepEqual(src, [1, 2, 3, 4, 5, 6]);
  assert.equal(pickRandom(src, 3, rand).length, 3);
  assert.equal(new Set(pickRandom(src, 4, rand)).size, 4);
  assert.equal(pickRandom(src, 99, rand).length, 6);
  assert.deepEqual(pickRandom(src, 0, rand), []);

  // durée conseillée : arrondie à 30 s, plus longue si plus difficile
  const easy = suggestedDurationSec([{ kind: 'single', difficulty: 1 }, { kind: 'true_false', difficulty: 1 }]);
  const hard = suggestedDurationSec([{ kind: 'single', difficulty: 5 }, { kind: 'true_false', difficulty: 5 }]);
  assert.equal(easy, 90);
  assert.ok(hard > easy && hard % 30 === 0);
  assert.equal(suggestedDurationSec([]), 30);

  assert.equal(remainingSec(1000, 1000 + 61000, 120), 59);
  assert.equal(remainingSec(1000, 1000 + 500000, 120), 0);
  assert.equal(formatClock(75), '01:15');
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(-5), '00:00');
  assert.equal(formatClock(3599.6), '60:00');

  const e = (id, topicId, status, score, maxScore, timeMs, skipped = false) => ({ questionId: id, topicId, difficulty: 2, status, score, maxScore, timeMs, skipped });
  const sum = summarizeSession([
    e('a', 't1', 'correct', 1, 1, 10000),
    e('b', 't1', 'wrong', 0, 1, 30000),
    e('c', 't2', 'partial', 0.5, 1, 20000),
    e('d', 't2', 'blank', 0, 1, 5000, true),
    e('f', 't3', 'wrong', 0, 2, 8000),
  ]);
  assert.equal(sum.total, 5);
  assert.equal(sum.correct, 1); assert.equal(sum.partial, 1); assert.equal(sum.wrong, 2); assert.equal(sum.skipped, 1);
  assert.equal(sum.score, 1.5); assert.equal(sum.maxScore, 6);
  assert.equal(sum.percent, 25);
  assert.equal(sum.totalTimeMs, 73000);
  assert.equal(sum.avgTimeMs, 17000, 'moyenne sur les 4 questions répondues');
  assert.equal(sum.slowestQuestionId, 'b');
  assert.deepEqual(sum.byTopic.map((g) => [g.topicId, g.lost]), [['t3', 2], ['t1', 1], ['t2', 1.5]].sort((a, b) => b[1] - a[1]));
  assert.equal(sum.byTopic[0].topicId, 't3');
  const empty = summarizeSession([]);
  assert.equal(empty.percent, 0); assert.equal(empty.avgTimeMs, 0); assert.equal(empty.slowestQuestionId, null); assert.deepEqual(empty.byTopic, []);
  const perfect = summarizeSession([e('a', 't1', 'correct', 1, 1, 5)]);
  assert.equal(perfect.percent, 100); assert.deepEqual(perfect.byTopic, []);
});
console.log(`\n${n} groupes de tests réussis`);
