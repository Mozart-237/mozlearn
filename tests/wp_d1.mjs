// Tests du lot d1 : concours blancs (règles, minuteur, reprise), analyse, banque de questions, tests d'aptitude.
import assert from 'node:assert/strict';
import { createTestDb } from './helpers/db.mjs';
import { specFromRow, buildMockPlan, scoreMockPaper, scoreMockExam, rawToUserAnswer, mulberry32, INDICATIVE_PASS_MARK } from '../features/mock/rules.ts';
import { startTimer, tick, remainingSecFor, pauseTimer, resumeTimer, isTimeUp, timeLevel, formatHms, lockPolicy, summarizeEvents } from '../features/mock/timer.ts';
import { analyzeExam, buildRemedialPlan, localRank, expectedMsFor } from '../features/postexam/analysis.ts';
import { calibrateDifficulty, canTransition, activeFilterCount, EMPTY_QBANK_FILTERS, likePattern } from '../features/qbank/filters.ts';
import { APT_BANK, SYNONYM_GROUPS } from '../features/mock/aptitudeBank.ts';
import { gradeAptitude, pickAptitude, aptDurationSec } from '../features/mock/aptitude.ts';
import { MockSessionTransportSimulation } from '../features/mock/transport.ts';
import * as R from '../features/mock/repository.ts';
import * as Q from '../features/qbank/repository.ts';

let n = 0;
const step = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };

// ---------- Épreuves construites (modèle ISE) : aucune dépendance au seed b1 ----------
const row = (o) => ({ id: 'p', name: '{"fr":"P"}', subject_id: 's', coefficient: 1, duration_min: 60, format: 'written', max_score: 20, negative_marking: 0, eliminatory: 0, rule_kind: null, rule_threshold: null, rule_scale: null, rule_weight: null, questions: null, ...o });
const CLAS = [
  row({ id: 'maths1', coefficient: 30, duration_min: 240, eliminatory: 1, rule_kind: 'eliminatory_part', rule_threshold: 6, rule_scale: 10, rule_weight: 0.2 }),
  row({ id: 'og', coefficient: 25, duration_min: 180 }),
  row({ id: 'maths2', coefficient: 30, duration_min: 180 }),
  row({ id: 'contraction', coefficient: 15, duration_min: 180 }),
].map(specFromRow);
const ECO = [
  row({ id: 'og', coefficient: 15, duration_min: 240 }),
  row({ id: 'maths1', coefficient: 30, duration_min: 240, eliminatory: 1, rule_kind: 'filter', rule_threshold: 5 }),
  row({ id: 'eco', coefficient: 30, duration_min: 240 }),
  row({ id: 'maths2', coefficient: 20, duration_min: 180 }),
  row({ id: 'anglais', coefficient: 5, duration_min: 60, format: 'qcm', questions: 75 }),
].map(specFromRow);

await step('specFromRow : règles ISE lues depuis les données', () => {
  assert.equal(CLAS[0].part.questions, 10);
  assert.equal(CLAS[0].part.threshold, 6);
  assert.equal(CLAS[0].part.weight, 0.2);
  assert.equal(CLAS[0].durationMin, 240);
  assert.equal(CLAS[0].thresholdUnknown, false);
  assert.equal(ECO[1].filter, true);
  assert.equal(ECO[1].eliminatoryBelow, 5);
  assert.equal(ECO[4].questionCount, 75);
  const unk = specFromRow(row({ eliminatory: 1 }));
  assert.equal(unk.thresholdUnknown, true);
  assert.equal(unk.eliminatoryBelow, null);
  assert.equal(specFromRow(row({ duration_min: null })).durationMin, 60);
});

const mkQ = (id, topicId = 't1') => ({ id, topicId, kind: 'single', points: 1, correctChoiceIds: [`${id}a`] });
const answerRight = (q) => ({ type: 'choices', choiceIds: [`${q.id}a`] });
const answerWrong = (q) => ({ type: 'choices', choiceIds: [`${q.id}b`] });

await step('buildMockPlan : tirage sans répétition, déterministe, part éliminatoire en tête', () => {
  const pools = { maths1: Array.from({ length: 50 }, (_, i) => `m${i}`), og: ['o1', 'o2'], maths2: Array.from({ length: 50 }, (_, i) => `m${i}`), contraction: [] };
  const a = buildMockPlan({ specs: CLAS, pools, size: 'full', seed: 7 });
  const b = buildMockPlan({ specs: CLAS, pools, size: 'full', seed: 7 });
  assert.deepEqual(a, b);
  const [m1, og, m2, co] = a.papers;
  assert.equal(m1.questionIds.length, 20);
  assert.equal(m1.partIds.length, 10);
  assert.deepEqual(m1.partIds, m1.questionIds.slice(0, 10));
  assert.equal(m1.durationSec, 240 * 60);
  assert.equal(og.questionIds.length, 2);
  assert.equal(co.status, 'no_questions');
  assert.equal(m2.questionIds.filter((id) => m1.questionIds.includes(id)).length, 0);
  assert.equal(m2.reused, false);
  const short = buildMockPlan({ specs: CLAS, pools, size: 'short', seed: 7 });
  assert.equal(short.papers[0].questionIds.length, 7);
  assert.ok(short.papers[0].durationSec < 240 * 60);
  const tiny = buildMockPlan({ specs: [CLAS[0], CLAS[2]], pools: { maths1: ['a', 'b', 'c'], maths2: ['a', 'b', 'c'] }, size: 'full', seed: 1 });
  assert.equal(tiny.papers[1].reused, true);
  const r1 = mulberry32(5)(); assert.ok(r1 >= 0 && r1 < 1);
});

await step('correction : exercice 1 éliminatoire <6/10 (cycle long/AS)', () => {
  const part = Array.from({ length: 10 }, (_, i) => mkQ(`e${i}`));
  const rest = Array.from({ length: 10 }, (_, i) => mkQ(`r${i}`));
  const qs = [...part, ...rest];
  const partIds = part.map((q) => q.id);
  const ans = (nPartOk, nRestOk) => Object.fromEntries([
    ...part.map((q, i) => [q.id, i < nPartOk ? answerRight(q) : answerWrong(q)]),
    ...rest.map((q, i) => [q.id, i < nRestOk ? answerRight(q) : answerWrong(q)]),
  ]);
  const ok = scoreMockPaper(CLAS[0], qs, partIds, ans(6, 10));
  assert.equal(ok.partGrade, 6);
  assert.equal(ok.partEliminated, false);
  assert.equal(ok.grade, 0.2 * 12 + 0.8 * 20); // 18.4
  const ko = scoreMockPaper(CLAS[0], qs, partIds, ans(5, 10));
  assert.equal(ko.partEliminated, true);
  assert.equal(ko.partGrade, 5);
  assert.equal(ko.grade, 0.2 * 10 + 0.8 * 20);
  const out = scoreMockExam(CLAS, [ko], 10);
  assert.equal(out.eliminations.length, 1);
  assert.deepEqual(out.eliminations[0], { paperId: 'maths1', kind: 'part', value: 5, threshold: 6, scale: 10 });
  assert.equal(out.admissible, false);
  assert.equal(out.complete, false);
  assert.deepEqual(out.missingPaperIds.sort(), ['contraction', 'maths2', 'og']);
});

await step('correction : épreuve filtrante <5 (option économie), moyenne pondérée, points négatifs', () => {
  const qs = Array.from({ length: 4 }, (_, i) => mkQ(`x${i}`));
  const grade = (spec, k) => scoreMockPaper(spec, qs, [], Object.fromEntries(qs.map((q, i) => [q.id, i < k ? answerRight(q) : answerWrong(q)])));
  const low = grade(ECO[1], 0); // 0/20
  const high = grade(ECO[1], 1); // 5/20 : pas filtré (>=5)
  assert.equal(high.grade, 5);
  assert.equal(high.belowThreshold, false);
  assert.equal(low.belowThreshold, true);
  const results = [grade(ECO[0], 4), grade(ECO[1], 0), grade(ECO[2], 2), grade(ECO[3], 4), grade(ECO[4], 3)];
  const out = scoreMockExam(ECO, results);
  assert.equal(out.complete, true);
  assert.equal(out.eliminations.length, 1);
  assert.equal(out.eliminations[0].kind, 'filter');
  assert.deepEqual(out.notCorrectedPaperIds.sort(), ['anglais', 'eco', 'maths2', 'og']);
  assert.equal(out.admissible, false);
  // (20*15 + 0*30 + 10*30 + 20*20 + 15*5) / 100 = 10.75
  assert.equal(out.average, 10.75);
  assert.equal(out.coefficientTotal, 100);
  // moyenne sans élimination
  const fine = scoreMockExam(ECO, [grade(ECO[0], 4), grade(ECO[1], 4), grade(ECO[2], 4), grade(ECO[3], 4), grade(ECO[4], 4)]);
  assert.equal(fine.admissible, true);
  assert.equal(fine.average, 20);
  assert.equal(INDICATIVE_PASS_MARK, 10);
  // points négatifs : 1/4 de point retiré par mauvaise réponse
  const neg = specFromRow(row({ id: 'neg', negative_marking: 0.25, format: 'qcm' }));
  const r = scoreMockPaper(neg, qs, [], { x0: answerRight(qs[0]), x1: answerRight(qs[1]), x2: answerWrong(qs[2]), x3: null });
  assert.equal(r.rawScore, 1.75);
  assert.equal(r.grade, 8.75);
  assert.equal(r.blank, 1);
  // concours incomplet sans élimination : on ne conclut pas
  assert.equal(scoreMockExam(ECO, [grade(ECO[0], 4)]).admissible, null);
});

await step('rawToUserAnswer', () => {
  assert.deepEqual(rawToUserAnswer('single', '{"choices":["a"]}'), { type: 'choices', choiceIds: ['a'] });
  assert.deepEqual(rawToUserAnswer('numeric', '{"text":"3,5"}'), { type: 'numeric', value: 3.5 });
  assert.deepEqual(rawToUserAnswer('short_text', '{"text":" Dakar "}'), { type: 'text', value: 'Dakar' });
  assert.equal(rawToUserAnswer('single', null), null);
  assert.equal(rawToUserAnswer('single', '{"choices":[]}'), null);
  assert.equal(rawToUserAnswer('numeric', 'pas du json'), null);
  assert.equal(rawToUserAnswer('numeric', '{"text":"abc"}'), null);
});

await step('minuteur : survit à la veille, pause, recul d\'horloge, niveaux', () => {
  const t0 = 1_000_000;
  let s = startTimer(t0, 3600, false);
  assert.equal(remainingSecFor(s, t0), 3600);
  // téléphone en veille 20 minutes, aucun battement : le temps a quand même coulé
  assert.equal(remainingSecFor(s, t0 + 20 * 60_000), 2400);
  assert.equal(isTimeUp(s, t0 + 3600_000 - 1), false);
  assert.equal(isTimeUp(s, t0 + 3600_000), true);
  assert.equal(remainingSecFor(s, t0 + 99 * 3600_000), 0);
  // recul d'horloge : l'heure effective ne recule pas
  let r = tick(s, t0 + 600_000); s = r.state;
  assert.equal(r.clockBack, false);
  r = tick(s, t0 + 100_000); s = r.state;
  assert.equal(r.clockBack, true);
  assert.equal(s.clockBackMs, 500_000);
  assert.equal(remainingSecFor(s, t0 + 100_000), 3000); // pas de temps regagné
  // pause refusée en mode strict, acceptée à l'entraînement
  assert.equal(pauseTimer(s, t0 + 700_000), s);
  let p = startTimer(t0, 600, true);
  p = pauseTimer(p, t0 + 100_000);
  assert.equal(remainingSecFor(p, t0 + 400_000), 500);
  p = resumeTimer(p, t0 + 400_000);
  assert.equal(p.pausedMs, 300_000);
  assert.equal(remainingSecFor(p, t0 + 500_000), 400);
  assert.equal(timeLevel(3000, 3600), 'ok');
  assert.equal(timeLevel(800, 3600), 'warning');
  assert.equal(timeLevel(50, 3600), 'urgent');
  assert.equal(formatHms(3725), '1:02:05');
  assert.equal(formatHms(65), '01:05');
  assert.equal(lockPolicy('strict').blockBack, true);
  assert.equal(lockPolicy('strict').allowPause, false);
  assert.equal(lockPolicy('training').allowPause, true);
  assert.deepEqual(summarizeEvents([{ kind: 'leave', at: 10 }, { kind: 'return', at: 40 }, { kind: 'leave', at: 50 }, { kind: 'clock_back', at: 55 }, { kind: 'return', at: 60 }, { kind: 'resume', at: 61 }]), { leaves: 2, awayMs: 40, clockBacks: 1, resumes: 1 });
});

await step('analyse post-épreuve : gain par chapitre, étourderies, sautées, rang local honnête', () => {
  const E = (o) => ({ questionId: 'q', paperId: 'p1', topicId: 'T1', kind: 'single', difficulty: 2, status: 'correct', score: 1, maxScore: 1, timeMs: 40000, expectedMs: 56000, answered: true, flagged: false, ...o });
  const entries = [
    E({ questionId: 'a', status: 'wrong', score: 0, timeMs: 8000, topicId: 'T1' }),
    E({ questionId: 'b', status: 'wrong', score: 0, timeMs: 50000, topicId: 'T2' }),
    E({ questionId: 'c', status: 'blank', score: 0, answered: false, flagged: true, topicId: 'T2' }),
    E({ questionId: 'd', status: 'wrong', score: 0, timeMs: 150000, topicId: 'T3' }),
    E({ questionId: 'e', status: 'correct', topicId: 'T1', paperId: 'p2' }),
  ];
  const an = analyzeExam(entries, [{ paperId: 'p1', coefficient: 3, maxScore: 20, rawMax: 4 }, { paperId: 'p2', coefficient: 1, maxScore: 20, rawMax: 1 }], { T1: 0.9, T2: 0.9, T3: 0.1 });
  assert.deepEqual(an.skipped, ['c']);
  assert.deepEqual(an.flaggedUnanswered, ['c']);
  assert.equal(an.errorByQuestion.a, 'hasty');
  assert.equal(an.errorByQuestion.b, 'careless');
  assert.equal(an.errorByQuestion.d, 'gap');
  assert.deepEqual(an.carelessIds.sort(), ['a', 'b']);
  assert.deepEqual(an.overTime, ['d']);
  assert.equal(an.slowest[0].questionId, 'd');
  // chaque question perdue du papier p1 vaut 1/4 * 20 * 3/4 = 3,75 points de moyenne
  assert.equal(an.byTopic.find((t) => t.topicId === 'T2').gainOnAverage, 7.5);
  assert.equal(an.byTopic[0].topicId, 'T2');
  assert.equal(an.totalGain, 15);
  assert.ok(Math.abs(an.byTopic.reduce((s, t) => s + t.share, 0) - 1) < 1e-9);
  const plan = buildRemedialPlan(an.byTopic, 120);
  assert.equal(plan[0].topicId, 'T2');
  assert.equal(plan[0].priority, 1);
  assert.equal(plan.reduce((s, p) => s + p.minutes, 0) >= 100, true);
  assert.ok(plan[0].steps.includes('quiz'));
  // rang local : pas de percentile inventé avec moins de 3 essais
  assert.equal(localRank(12, []).percentile, null);
  assert.equal(localRank(12, []).isBest, true);
  assert.equal(localRank(12, [10, 14]).percentile, null);
  const rk = localRank(12, [10, 14, 8, 11]);
  assert.equal(rk.percentile, 75); // 8, 10 et 11 sont en dessous de 12 : 3 sur 4
  assert.equal(expectedMsFor('single', 1), 45000);
  assert.equal(expectedMsFor('numeric', 5, 30), 30000);
});

// ---------- Banque d'aptitude : chaque réponse est recalculée indépendamment ----------
const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function seqPredictions(t) {
  const preds = new Set();
  const d = (a) => a.slice(1).map((v, i) => v - a[i]);
  // différences finies : niveau constant observé sur au moins 2 valeurs
  let level = t.slice();
  const lasts = [];
  for (let order = 0; order < 3; order += 1) {
    lasts.push(level[level.length - 1]);
    level = d(level);
    if (level.length >= 2 && level.every((v) => v === level[0])) {
      let next = level[0];
      for (let k = lasts.length - 1; k >= 0; k -= 1) next += lasts[k];
      preds.add(next);
      break;
    }
  }
  // géométrique
  if (t.every((v) => v !== 0) && t.slice(1).every((v, i) => v * t[0] === t[i + 1] * t[1] && Number.isInteger(v / t[i]) === Number.isInteger(t[1] / t[0])) && t[1] % t[0] === 0) {
    const r = t[1] / t[0];
    if (t.slice(1).every((v, i) => v === t[i] * r)) preds.add(t[t.length - 1] * r);
  }
  if (t.length >= 4 && t.slice(1).every((v, i) => v < t[i]) && t.slice(1).every((v, i) => t[i] === 2 * v)) preds.add(t[t.length - 1] / 2);
  // Fibonacci
  if (t.length >= 5 && t.slice(2).every((v, i) => v === t[i] + t[i + 1])) preds.add(t[t.length - 1] + t[t.length - 2]);
  // différences géométriques (3, 5, 9, 17 : écarts 2, 4, 8)
  const dd = d(t);
  if (dd.length >= 3 && dd.every((v) => v !== 0) && dd.slice(1).every((v, i) => v === dd[i] * (dd[1] / dd[0]))) preds.add(t[t.length - 1] + dd[dd.length - 1] * (dd[1] / dd[0]));
  // puissances consécutives
  for (let p = 2; p <= 4; p += 1) {
    const k = Math.round(Math.pow(t[0], 1 / p));
    if (k >= 1 && t.every((v, i) => v === (k + i) ** p)) preds.add((k + t.length) ** p);
  }
  // nombres premiers consécutifs
  const isPrime = (x) => x > 1 && Array.from({ length: Math.max(0, Math.floor(Math.sqrt(x)) - 1) }, (_, i) => i + 2).every((q) => x % q !== 0);
  const firstPrimes = []; for (let x = 2; firstPrimes.length < t.length + 1; x += 1) if (isPrime(x)) firstPrimes.push(x);
  if (t.every((v, i) => v === firstPrimes[i])) preds.add(firstPrimes[t.length]);
  return [...preds];
}

await step('banque d\'aptitude : structure', () => {
  const ids = APT_BANK.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const type of ['sequence', 'logic', 'speed', 'verbal']) assert.ok(APT_BANK.filter((i) => i.type === type).length >= 7, type);
  for (const it of APT_BANK) {
    assert.ok(it.choices.length >= 3, it.id);
    assert.equal(new Set(it.choices).size, it.choices.length, `${it.id} : choix en double`);
    assert.ok(Number.isInteger(it.correct) && it.correct >= 0 && it.correct < it.choices.length, it.id);
    assert.ok([1, 2, 3].includes(it.difficulty));
  }
  const positions = new Set(APT_BANK.map((i) => i.correct));
  assert.ok(positions.size >= 3, 'la bonne réponse doit varier de place');
});

await step('banque d\'aptitude : suites recalculées (une seule règle possible)', () => {
  for (const it of APT_BANK.filter((i) => i.type === 'sequence')) {
    const preds = seqPredictions(it.terms);
    assert.deepEqual(preds, [Number(it.choices[it.correct])], `${it.id} : prédictions ${preds}`);
    for (const [i, c] of it.choices.entries()) if (i !== it.correct) assert.notEqual(Number(c), preds[0], it.id);
  }
});

await step('banque d\'aptitude : calcul rapide recalculé', () => {
  for (const it of APT_BANK.filter((i) => i.type === 'speed')) {
    assert.match(it.expr, /^[0-9+\-*/().\s]+$/);
    const v = Function(`"use strict"; return (${it.expr});`)();
    assert.ok(Math.abs(v - Number(it.choices[it.correct])) < 1e-9, `${it.id} : ${it.expr} = ${v}`);
    it.choices.forEach((c, i) => { if (i !== it.correct) assert.ok(Math.abs(Number(c) - v) > 1e-9, `${it.id} : distracteur égal à la réponse`); });
  }
});

await step('banque d\'aptitude : logique vérifiée par force brute sur tous les ordres', () => {
  const perms = (a) => a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  for (const it of APT_BANK.filter((i) => i.type === 'logic')) {
    const ents = [...new Set(it.relations.flat())];
    assert.deepEqual([...ents].sort(), [...it.choices].sort(), `${it.id} : les choix doivent être les éléments donnés`);
    const ok = perms(ents).filter((p) => it.relations.every(([x, y]) => p.indexOf(x) < p.indexOf(y))); // du plus grand au plus petit
    assert.ok(ok.length >= 1, `${it.id} : relations contradictoires`);
    const extremes = new Set(ok.map((p) => (it.ask === 'max' ? p[0] : p[p.length - 1])));
    assert.deepEqual([...extremes], [it.choices[it.correct]], `${it.id}`);
  }
});

await step('banque d\'aptitude : aptitude verbale (anagrammes, ordre alphabétique, synonymes)', () => {
  const letters = (w) => strip(w).split('').sort().join('');
  for (const it of APT_BANK.filter((i) => i.type === 'verbal')) {
    const right = it.choices[it.correct];
    if (it.verbal === 'anagram') {
      const hits = it.choices.filter((c) => strip(c) !== strip(it.word) && letters(c) === letters(it.word));
      assert.deepEqual(hits, [right], it.id);
    } else if (it.verbal === 'alpha_first' || it.verbal === 'alpha_last') {
      const sorted = [...it.choices].sort((a, b) => (strip(a) < strip(b) ? -1 : strip(a) > strip(b) ? 1 : 0));
      assert.equal(it.verbal === 'alpha_first' ? sorted[0] : sorted[sorted.length - 1], right, it.id);
    } else if (it.verbal === 'synonym') {
      const group = SYNONYM_GROUPS.find((g) => g.includes(it.word));
      assert.ok(group, `${it.id} : mot absent du lexique`);
      assert.deepEqual(it.choices.filter((c) => group.includes(c) && c !== it.word), [right], it.id);
      assert.ok(!it.choices.includes(it.word));
    } else assert.fail(`${it.id} : type verbal inconnu`);
  }
});

await step('moteur d\'aptitude : tirage, durée, correction', () => {
  const items = pickAptitude(['speed', 'sequence'], 8, 3);
  assert.equal(items.length, 8);
  assert.ok(items.every((i) => ['speed', 'sequence'].includes(i.type)));
  assert.deepEqual(items, pickAptitude(['speed', 'sequence'], 8, 3));
  assert.equal(pickAptitude(['logic'], 99, 1).length, APT_BANK.filter((i) => i.type === 'logic').length);
  assert.ok(aptDurationSec(items) >= 8 * 20);
  const answers = items.map((it, i) => (i < 4 ? it.correct : i < 6 ? (it.correct + 1) % it.choices.length : null));
  const res = gradeAptitude(items, answers, items.map(() => 10000), 0.25);
  assert.equal(res.correct, 4);
  assert.equal(res.wrong, 2);
  assert.equal(res.blank, 2);
  assert.equal(res.score, 3.5);
  assert.equal(res.percent, 44);
  assert.equal(res.avgTimeMs, 10000);
  assert.equal(res.perMinute, 4); // 4 bonnes réponses en 6 x 10 s
  assert.equal(gradeAptitude(items, items.map(() => null), []).score, 0);
});

await step('banque de questions : filtres purs, transitions, calibrage', () => {
  assert.equal(activeFilterCount(EMPTY_QBANK_FILTERS), 0);
  assert.equal(activeFilterCount({ ...EMPTY_QBANK_FILTERS, subjectId: 's', favoritesOnly: true, search: ' x ', minFrequency: 2 }), 4);
  assert.equal(likePattern(' 50%_a '), '%50\\%\\_a%');
  assert.equal(canTransition('draft', 'approved'), false);
  assert.equal(canTransition('in_review', 'approved'), true);
  assert.equal(canTransition('approved', 'needs_fix'), true);
  assert.equal(calibrateDifficulty({ declared: 1, answered: 3, correct: 0 }).observed, null);
  const hard = calibrateDifficulty({ declared: 1, answered: 10, correct: 1 });
  assert.equal(hard.observed, 5);
  assert.equal(hard.mismatch, true);
  assert.equal(calibrateDifficulty({ declared: 3, answered: 10, correct: 5 }).observed, 3);
  assert.equal(calibrateDifficulty({ declared: 3, answered: 10, correct: 5 }).mismatch, false);
});

await step('contrat serveur : la simulation ne renvoie aucune donnée inventée', async () => {
  const tr = new MockSessionTransportSimulation();
  assert.equal(tr.simulated, true);
  assert.deepEqual(await tr.listScheduled('x'), []);
  assert.equal(await tr.fetchRanking('x'), null);
});

// ---------- Base réelle : concours blanc complet ----------
const db = await createTestDb();
const T0 = 1_800_000_000_000;
await db.runAsync("INSERT INTO users (id, display_name, created_at, updated_at) VALUES ('u_d1', 'Élève', 0, 0)");
await db.runAsync("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('current_user_id', 'u_d1')");
const country = (await db.getFirstAsync('SELECT id FROM countries LIMIT 1')).id;
await db.runAsync("INSERT INTO exams (id, country_id, code, name_i18n, category, updated_at) VALUES ('e_D1T', ?, 'D1T', '{\"fr\":\"Concours test d1\"}', 'autre', 0)", [country]);
const addPaper = async (id, subject, coef, dur, elim, rule) => {
  await db.runAsync("INSERT INTO exam_papers (id, exam_id, subject_id, name_i18n, coefficient, duration_min, format, max_score, negative_marking, eliminatory, updated_at) VALUES (?, 'e_D1T', ?, ?, ?, ?, 'qcm', 20, 0.25, ?, 0)", [id, subject, JSON.stringify({ fr: id }), coef, dur, elim]);
  await db.runAsync('INSERT INTO ex_paper_ext (paper_id, rule_kind, rule_threshold, rule_scale, rule_weight, position) VALUES (?, ?, ?, ?, ?, ?)', [id, rule?.[0] ?? null, rule?.[1] ?? null, rule?.[2] ?? null, rule?.[3] ?? null, { pm1: 0, pog: 1, pm2: 2, pc: 3 }[id]]);
};
await addPaper('pm1', 's_mathematiques', 30, 240, 1, ['eliminatory_part', 6, 10, 0.2]);
await addPaper('pog', 's_institutions', 25, 180, 0, null);
await addPaper('pm2', 's_mathematiques', 30, 180, 0, null);
await addPaper('pc', 's_redaction', 15, 180, 0, null);

const correctRaw = (q) => q.choices.length ? JSON.stringify({ choices: q.choices.filter((c) => c.correct).map((c) => c.id) })
  : JSON.stringify({ text: q.kind === 'numeric' ? String(q.answerKey.numeric) : q.answerKey.accepted[0] });
const wrongRaw = (q) => q.choices.length ? JSON.stringify({ choices: [q.choices.find((c) => !c.correct).id] }) : JSON.stringify({ text: '987654' });

let sid;
await step('base : liste des concours blancs et création (épreuve sans question ignorée)', async () => {
  const exams = await R.listMockExams(db, 'fr');
  const mine = exams.find((e) => e.examId === 'e_D1T');
  assert.equal(mine.papers.length, 4);
  assert.equal(mine.playable, 3);
  assert.equal(mine.papers[0].available, 25);
  await assert.rejects(R.createMockSession(db, { examId: 'e_inconnu', size: 'full', mode: 'strict' }), /no_papers/);
  sid = await R.createMockSession(db, { examId: 'e_D1T', size: 'full', mode: 'strict', seed: 42, now: T0 });
  const s = await R.loadMockSession(db, sid, 'fr');
  assert.equal(s.papers.length, 4);
  assert.deepEqual(s.papers.map((p) => p.status), ['pending', 'pending', 'pending', 'skipped']);
  assert.equal(s.papers[0].questionIds.length, 20);
  assert.equal(s.papers[0].partIds.length, 10);
  assert.equal(s.papers[0].durationSec, 240 * 60);
  assert.equal(s.papers[0].spec.part.threshold, 6);
  assert.equal(s.papers[0].spec.negativeMarking, 0.25);
  assert.equal(s.mode, 'strict');
  assert.equal(s.papers[0].name, 'pm1');
  assert.equal((await R.findOpenSession(db, 'e_D1T')).id, sid);
});

await step('base : minuteur persistant, une épreuve à la fois, reprise après interruption', async () => {
  await R.startPaper(db, sid, 'pm1', T0);
  await assert.rejects(R.startPaper(db, sid, 'pog', T0 + 1000), /another_running/);
  const again = await R.startPaper(db, sid, 'pm1', T0 + 5000); // déjà lancée : le minuteur d'origine est conservé
  assert.equal(again.startedAt, T0);
  const s = await R.loadMockSession(db, sid, 'fr');
  const p = s.papers[0];
  const qs = await R.loadQuestionsByIds(db, p.questionIds, 'fr');
  // 5 mauvaises réponses sur les 10 du premier exercice, tout le reste juste
  for (const q of qs) {
    const isPart = p.partIds.indexOf(q.id);
    const wrong = isPart >= 0 && isPart < 5;
    assert.equal(await R.saveMockAnswer(db, sid, 'pm1', q.id, { raw: wrong ? wrongRaw(q) : correctRaw(q), addTimeMs: 20000 }, T0 + 60_000), true);
  }
  await R.saveMockAnswer(db, sid, 'pm1', qs[0].id, { flagged: true }, T0 + 61_000);
  // le téléphone s'éteint 3 h : à la reprise il reste 1 h, la copie est conservée
  const r1 = await R.resumeSession(db, sid, T0 + 3 * 3600_000);
  assert.deepEqual(r1.expired, []);
  const hb = await R.heartbeat(db, sid, 'pm1', T0 + 3 * 3600_000 + 1000);
  assert.equal(hb.remainingSec, 3600 - 1);
  const back = await R.heartbeat(db, sid, 'pm1', T0 + 2 * 3600_000); // horloge reculée : pas de temps regagné
  assert.equal(back.clockBack, true);
  assert.equal(back.remainingSec, 3600 - 1);
  const after = await R.loadMockSession(db, sid, 'fr');
  assert.equal(Object.keys(after.papers[0].answers).length, 20);
  assert.equal(after.papers[0].flags[qs[0].id], true);
  // mode strict : pas de pause
  const t = await R.setPaused(db, sid, 'pm1', true, T0 + 3 * 3600_000 + 2000);
  assert.equal(t.pausedAt, null);
  // temps écoulé : les modifications sont refusées
  assert.equal(await R.saveMockAnswer(db, sid, 'pm1', qs[1].id, { raw: wrongRaw(qs[1]) }, T0 + 4 * 3600_000 + 1), false);
  const res = await R.finishPaper(db, sid, 'pm1', 'submit', T0 + 3 * 3600_000 + 5000);
  assert.equal(res.partGrade, 3.75); // 5 justes moins 5 x 0,25
  assert.equal(res.partEliminated, true);
  assert.equal(res.blank, 0);
  assert.equal(res.questions.length, 20);
  const idem = await R.finishPaper(db, sid, 'pm1', 'submit', T0 + 9e9);
  assert.equal(idem.grade, res.grade);
});

await step('base : épreuve expirée corrigée automatiquement à la reprise, copie blanche = 0', async () => {
  await R.startPaper(db, sid, 'pog', T0 + 3.1 * 3600_000);
  const r = await R.resumeSession(db, sid, T0 + 3.1 * 3600_000 + 181 * 60_000);
  assert.deepEqual(r.expired, ['pog']);
  assert.equal(r.finished, false);
  const s = await R.loadMockSession(db, sid, 'fr');
  assert.equal(s.papers[1].status, 'expired');
  assert.equal(s.papers[1].result.grade, 0);
  assert.equal(s.papers[1].result.blank, s.papers[1].questionIds.length);
});

let stored;
await step('base : séance clôturée — moyenne pondérée, élimination, analyse, historique, carnet', async () => {
  const t1 = T0 + 7 * 3600_000;
  await R.startPaper(db, sid, 'pm2', t1);
  const p = (await R.loadMockSession(db, sid, 'fr')).papers[2];
  const qs = await R.loadQuestionsByIds(db, p.questionIds, 'fr');
  for (const q of qs) await R.saveMockAnswer(db, sid, 'pm2', q.id, { raw: correctRaw(q), addTimeMs: 15000 }, t1 + 1000);
  const pm2 = await R.finishPaper(db, sid, 'pm2', 'submit', t1 + 2000);
  assert.equal(pm2.grade, 20);
  assert.equal(await R.isSessionFinished(db, sid), true);
  stored = await R.finalizeSession(db, sid, t1 + 3000);
  const o = stored.outcome;
  assert.equal(o.complete, false); // l'épreuve sans question n'est pas simulée
  assert.deepEqual(o.missingPaperIds, ['pc']);
  assert.equal(o.coefficientCovered, 85);
  assert.equal(o.coefficientTotal, 100);
  assert.equal(o.eliminations.length, 1);
  assert.equal(o.eliminations[0].kind, 'part');
  assert.equal(o.admissible, false);
  const res = await R.loadMockResult(db, sid, 'fr');
  const g1 = res.session.papers[0].result.grade;
  assert.equal(o.average, Math.round(((g1 * 30 + 0 * 25 + 20 * 30) / 85) * 100) / 100);
  assert.equal(res.session.status, 'submitted');
  assert.equal(res.events.clockBacks, 1);
  assert.ok(res.events.resumes === 0);
  assert.ok(stored.analysis.skipped.length > 0);
  assert.ok(stored.analysis.byTopic.length > 0);
  assert.equal(stored.rank.cohortSize, 0);
  assert.equal(stored.rank.percentile, null);
  const at = await db.getFirstAsync("SELECT kind, score, max_score FROM attempts WHERE id = (SELECT attempt_id FROM d1_mock_sessions WHERE id = ?)", [sid]);
  assert.equal(at.kind, 'mock');
  assert.equal(at.score, o.average);
  assert.ok((await db.getFirstAsync('SELECT COUNT(*) AS n FROM sync_queue WHERE entity = ?', ['d1_mock_sessions'])).n >= 1);
  assert.ok((await db.getFirstAsync('SELECT COUNT(*) AS n FROM error_notebook WHERE user_id = ?', ['u_d1'])).n > 0);
  assert.equal((await R.finalizeSession(db, sid)).outcome.average, o.average); // idempotent
  assert.equal(await R.findOpenSession(db, 'e_D1T'), null);
});

await step('base : plan de rattrapage persistant', async () => {
  const plan = await R.saveRemedialPlan(db, sid, 90, T0);
  assert.ok(plan.length > 0 && plan.length <= 5);
  assert.ok(plan.every((p) => p.status === 'todo' && p.minutes >= 5));
  assert.equal((await R.saveRemedialPlan(db, sid, 90, T0)).length, plan.length); // rejouable
  await R.setRemedialDone(db, plan[0].id, true);
  assert.equal((await R.listRemedial(db, sid)).find((p) => p.id === plan[0].id).status, 'done');
});

await step('base : entraînement (pause autorisée), rang local seulement après 3 essais, abandon', async () => {
  const history = [];
  for (let i = 0; i < 3; i += 1) {
    const id = await R.createMockSession(db, { examId: 'e_D1T', size: 'short', mode: 'training', seed: i, now: T0 + (10 + i) * 3600_000 });
    await R.startPaper(db, id, 'pog', T0 + (10 + i) * 3600_000);
    if (i === 0) {
      const t = await R.setPaused(db, id, 'pog', true, T0 + 10 * 3600_000 + 60_000);
      assert.equal(t.pausedAt, T0 + 10 * 3600_000 + 60_000);
      const t2 = await R.setPaused(db, id, 'pog', false, T0 + 10 * 3600_000 + 360_000);
      assert.equal(t2.pausedMs, 300_000);
    }
    await R.finishPaper(db, id, 'pog', 'submit', T0 + (10 + i) * 3600_000 + 10);
    await R.abandonSession(db, id);
    history.push(id);
  }
  // les séances abandonnées ne comptent pas
  assert.equal((await R.listMockSessions(db, 'fr')).filter((s) => s.status === 'abandoned').length, 3);
  assert.equal(await R.findOpenSession(db, 'e_D1T'), null);
  // trois vraies séances terminées puis un quatrième essai
  const avgs = [];
  for (let i = 0; i < 4; i += 1) {
    const id = await R.createMockSession(db, { examId: 'e_D1T', size: 'short', mode: 'training', seed: 100 + i, now: T0 + (20 + i) * 3600_000 });
    const tt = T0 + (20 + i) * 3600_000;
    await R.startPaper(db, id, 'pog', tt);
    const s = await R.loadMockSession(db, id, 'fr');
    const qs = await R.loadQuestionsByIds(db, s.papers[1].questionIds, 'fr');
    for (const q of qs.slice(0, i)) await R.saveMockAnswer(db, id, 'pog', q.id, { raw: correctRaw(q) }, tt + 1);
    await R.finishPaper(db, id, 'pog', 'submit', tt + 2);
    await R.abandonSession(db, id); // les autres épreuves ne sont pas passées
    // clôture manuelle de la partie jouée
    await db.runAsync("UPDATE d1_mock_sessions SET status = 'in_progress' WHERE id = ?", [id]);
    await db.runAsync("UPDATE d1_mock_papers SET status = 'skipped' WHERE session_id = ? AND status = 'pending'", [id]);
    const o = await R.finalizeSession(db, id, tt + 3);
    avgs.push(o);
  }
  assert.equal(avgs[0].rank.cohortSize, 1); // 1 séance déjà terminée (la première)
  assert.equal(avgs[0].rank.percentile, null);
  assert.equal(avgs[3].rank.cohortSize, 4);
  assert.notEqual(avgs[3].rank.percentile, null);
  assert.ok(avgs[3].rank.percentile >= 0 && avgs[3].rank.percentile <= 100);
});

// ---------- Base réelle : banque de questions ----------
await step('base : banque de questions — filtres, favoris, signalement, versions, qualité, calibrage', async () => {
  const F = EMPTY_QBANK_FILTERS;
  const opts = await Q.loadQBankOptions(db, 'fr');
  assert.ok(opts.total > 20);
  const maths = await Q.countQuestions(db, { ...F, subjectId: 's_mathematiques' });
  assert.equal(maths, 25);
  const list = await Q.listQuestions(db, { ...F, subjectId: 's_mathematiques' }, 'fr', 10, 0);
  assert.equal(list.length, 10);
  const next = await Q.listQuestions(db, { ...F, subjectId: 's_mathematiques' }, 'fr', 10, 10);
  assert.equal(new Set([...list, ...next].map((r) => r.id)).size, 20);
  const qid = list[0].id;
  const diff = await Q.countQuestions(db, { ...F, subjectId: 's_mathematiques', difficulty: list[0].difficulty });
  assert.ok(diff >= 1 && diff <= 25);
  assert.equal((await Q.countQuestions(db, { ...F, search: 'zzzzqqqq' })), 0);
  // favoris
  assert.equal(await Q.toggleFavorite(db, qid, T0), true);
  assert.equal((await Q.listQuestions(db, { ...F, favoritesOnly: true }, 'fr')).length, 1);
  assert.equal((await Q.listQuestions(db, { ...F, favoritesOnly: true }, 'fr'))[0].favorite, true);
  assert.equal(await Q.toggleFavorite(db, qid, T0), false);
  assert.equal(await Q.countQuestions(db, { ...F, favoritesOnly: true }), 0);
  // statut par défaut : pas relue => brouillon
  const q0 = await Q.getQuality(db, qid);
  assert.equal(q0.version, 1);
  assert.equal(q0.status, list[0].reviewed ? 'approved' : 'draft');
  await assert.rejects(Q.setQualityStatus(db, qid, 'approved', null), /bad_transition/);
  await Q.setQualityStatus(db, qid, 'in_review', 'relecture lancée', T0);
  await Q.setQualityStatus(db, qid, 'approved', 'ok', T0 + 1);
  assert.equal((await db.getFirstAsync('SELECT reviewed FROM questions WHERE id = ?', [qid])).reviewed, 1);
  assert.equal(await Q.countQuestions(db, { ...F, quality: 'approved' }) >= 1, true);
  // signalement existant puis correction traçable
  await db.runAsync("INSERT INTO question_reports (id, user_id, question_id, reason, message, status, created_at, updated_at) VALUES ('qr_t', 'u_d1', ?, 'answer', 'erreur', 'open', 0, 0)", [qid]);
  assert.equal((await Q.listQuestions(db, { ...F, topicId: list[0].topicId }, 'fr')).find((r) => r.id === qid).reports, 1);
  const before = (await db.getFirstAsync('SELECT statement_i18n FROM questions WHERE id = ?', [qid])).statement_i18n;
  const v = await Q.republishQuestion(db, qid, { statement_i18n: JSON.stringify({ fr: 'Énoncé corrigé' }) }, 'énoncé reformulé', T0 + 2);
  assert.equal(v, 2);
  const versions = await Q.listVersions(db, qid, 'fr');
  assert.equal(versions.length, 1);
  assert.equal(versions[0].version, 1);
  assert.equal(versions[0].note, 'énoncé reformulé');
  assert.equal(JSON.stringify({ fr: versions[0].statement }), JSON.stringify({ fr: (JSON.parse(before)).fr }));
  assert.equal((await db.getFirstAsync('SELECT statement_i18n FROM questions WHERE id = ?', [qid])).statement_i18n, JSON.stringify({ fr: 'Énoncé corrigé' }));
  assert.equal((await db.getFirstAsync("SELECT status FROM question_reports WHERE id = 'qr_t'")).status, 'fixed');
  const q1 = await Q.getQuality(db, qid);
  assert.equal(q1.version, 2);
  assert.equal(q1.status, 'in_review');
  assert.equal((await db.getFirstAsync('SELECT reviewed FROM questions WHERE id = ?', [qid])).reviewed, 0);
  await assert.rejects(Q.republishQuestion(db, 'q_inconnue', {}, 'x'), /no_question/);
  // retrait : la question disparaît de la banque
  await Q.setQualityStatus(db, qid, 'retired', 'doublon', T0 + 3);
  assert.equal(await Q.countQuestions(db, { ...F, subjectId: 's_mathematiques' }), 24);
  const ov = await Q.qualityOverview(db);
  assert.ok(ov.total > 0);
  // calibrage : 6 essais ratés d'une question déclarée facile
  const easy = list.find((r) => r.id !== qid && r.difficulty <= 2) ?? list[1];
  await db.runAsync("INSERT INTO attempts (id, user_id, kind, started_at, status) VALUES ('at_cal', 'u_d1', 'practice', 0, 'submitted')");
  for (let i = 0; i < 6; i += 1) {
    await db.runAsync("INSERT INTO attempts (id, user_id, kind, started_at, status) VALUES (?, 'u_d1', 'practice', 0, 'submitted')", [`at_c${i}`]);
    await db.runAsync("INSERT INTO attempt_answers (id, attempt_id, question_id, answer, is_correct, score) VALUES (?, ?, ?, NULL, 0, 0)", [`aa_c${i}`, `at_c${i}`, easy.id]);
  }
  const cal = await Q.loadCalibration(db, easy.id);
  assert.equal(cal.samples >= 6, true);
  assert.equal(cal.observed, 5);
  assert.equal((await Q.loadCalibration(db, list[2].id)).observed, null); // trop peu d'essais : pas de calibrage
  assert.ok((await Q.listOpenReports(db, 'fr')).length >= 1);
});

await step('base : tests d\'aptitude enregistrés, export RGPD et effacement', async () => {
  const items = pickAptitude(['speed'], 5, 9);
  const g = gradeAptitude(items, items.map((i) => i.correct), items.map(() => 8000));
  const id = await R.saveAptitudeRun(db, { types: ['speed'], startedAt: T0, durationSec: 100, total: 5, correct: g.correct, wrong: g.wrong, blank: g.blank, score: g.score, avgTimeMs: g.avgTimeMs, expired: false, detail: g.byType }, T0);
  assert.ok(id);
  const runs = await R.listAptitudeRuns(db);
  assert.equal(runs[0].correct, 5);
  assert.deepEqual(runs[0].types, ['speed']);
  const { exportUserData, deleteAllUserData } = await import('../features/privacy/repository.ts');
  const exp = await exportUserData(db);
  for (const t of ['d1_mock_sessions', 'd1_mock_papers', 'd1_mock_events', 'd1_apt_runs', 'd1_remedial']) assert.ok(t in exp.tables, t);
  assert.ok(exp.tables.d1_mock_papers.length > 0);
  await deleteAllUserData(db);
  for (const t of ['d1_mock_sessions', 'd1_mock_papers', 'd1_mock_events', 'd1_apt_runs', 'd1_remedial']) {
    assert.equal((await db.getFirstAsync(`SELECT COUNT(*) AS n FROM ${t}`)).n, 0, t);
  }
});

console.log(`${n} contrôles du lot d1 réussis`);
