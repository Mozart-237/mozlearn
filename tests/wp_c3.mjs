// Tests du lot c3 (outils d'étude). Base SQLite réelle via tests/helpers/db.mjs.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createTestDb } from './helpers/db.mjs';
import { MIGRATIONS } from '../db/migrations.ts';
import { getMessages } from '../i18n/index.ts';
import * as C from '../features/tools/calc.ts';
import * as U from '../features/tools/units.ts';
import * as P from '../features/tools/periodic.ts';
import * as L from '../features/tools/latexBuilder.ts';
import * as D from '../features/tools/draw.ts';
import * as PM from '../features/tools/pomodoro.ts';
import * as S from '../features/tools/speech.ts';
import * as G from '../features/tools/glossary.ts';
import * as R from '../features/tools/repository.ts';
import { parseMath } from '../features/latex/math.ts';

let n = 0;
const test = async (name, fn) => { await fn(); n += 1; console.log('ok -', name); };
const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const ev = (s, o) => C.evaluate(s, o);
const code = (s, o) => { try { ev(s, o); } catch (e) { return e.code; } return 'ok'; };

await test('calculatrice : arithmétique et priorités', () => {
  assert.equal(ev('2+3*4'), 14); assert.equal(ev('(2+3)*4'), 20); assert.equal(ev('10/4'), 2.5); assert.equal(ev('7-10'), -3);
  assert.equal(ev('2^3^2'), 512, 'puissance associative à droite'); assert.equal(ev('-2^2'), -4); assert.equal(ev('2^-1'), 0.5);
  assert.equal(ev('2×3÷6'), 1); assert.equal(ev('1,5+1.5'), 3); assert.equal(ev('50%'), 0.5); assert.equal(ev('200*10%'), 20);
  assert.equal(ev('--3'), 3); assert.equal(ev('+4'), 4); assert.equal(ev('1e3+1'), 1001); assert.equal(ev('2.5E-1'), 0.25);
  assert.equal(ev('2(3+1)'), 8); assert.equal(ev('(1+1)(2+2)'), 8); near(ev('2pi'), 2 * Math.PI); assert.equal(ev('3!'), 6);
  assert.equal(ev('2*3!'), 12); assert.equal(ev('0!'), 1); assert.equal(ev('10!'), 3628800); assert.equal(ev('3!!'), 720);
});
await test('calculatrice : fonctions trigonométriques en degrés et radians', () => {
  assert.equal(ev('sin(30)'), ev('sin(30)')); near(ev('sin(30)'), 0.5); assert.equal(ev('sin(180)'), 0); assert.equal(ev('cos(90)'), 0);
  near(ev('cos(60)'), 0.5); near(ev('tan(45)'), 1); assert.equal(ev('cos(0)'), 1); assert.equal(ev('sin(90)'), 1);
  near(ev('sin(pi/6)', { mode: 'rad' }), 0.5); near(ev('cos(pi)', { mode: 'rad' }), -1); assert.equal(ev('sin(pi)', { mode: 'rad' }), 0);
  near(ev('asin(0.5)'), 30); near(ev('acos(0.5)'), 60); near(ev('atan(1)'), 45); near(ev('atan(1)', { mode: 'rad' }), Math.PI / 4);
  assert.equal(code('tan(90)'), 'domain'); assert.equal(code('tan(270)'), 'domain'); assert.equal(ev('tan(180)'), 0);
  assert.equal(code('asin(2)'), 'domain'); assert.equal(code('acos(-1.5)'), 'domain'); near(ev('sin 30'), 0.5); near(ev('sinh(0)'), 0); near(ev('cosh(0)'), 1);
});
await test('calculatrice : logarithmes, exponentielles, racines', () => {
  near(ev('ln(e)'), 1); assert.equal(ev('log(1000)'), 3); assert.equal(ev('log(100)'), 2); assert.equal(ev('log2(8)'), 3); near(ev('exp(1)'), Math.E);
  assert.equal(ev('sqrt(16)'), 4); assert.equal(ev('√9'), 3); assert.equal(ev('cbrt(27)'), 3); assert.equal(ev('abs(-5)'), 5);
  assert.equal(ev('floor(2.7)'), 2); assert.equal(ev('ceil(2.1)'), 3); assert.equal(ev('round(2.5)'), 3); assert.equal(ev('fact(5)'), 120);
  assert.equal(code('ln(0)'), 'domain'); assert.equal(code('log(-1)'), 'domain'); assert.equal(code('sqrt(-4)'), 'domain'); assert.equal(ev('e^2') > 7.38, true);
});
await test('calculatrice : erreurs, sécurité, mémoire, historique', () => {
  assert.equal(code(''), 'empty'); assert.equal(code('   '), 'empty'); assert.equal(code('1/0'), 'div0'); assert.equal(code('0^-1'), 'div0');
  for (const bad of ['2+', '(2', '2)', '*3', '2**3', '1..2', '1.2.3', '3 4 +', '#', 'a=1']) assert.ok(['syntax', 'unknown_name'].includes(code(bad)), bad);
  assert.equal(code('foo(2)'), 'unknown_name'); assert.equal(code('x+1'), 'unknown_name');
  assert.equal(code('171!'), 'overflow'); assert.equal(code('(-1)!'), 'domain'); assert.equal(code('2.5!'), 'domain'); assert.equal(code('10^400'), 'overflow');
  for (const evil of ['process.exit()', 'constructor', 'globalThis', '__proto__', 'require("fs")', 'this', 'alert(1)', '`1`', '1;2']) assert.notEqual(code(evil), 'ok', evil);
  assert.equal(code('('.repeat(500) + '1' + ')'.repeat(500)), 'syntax', 'longueur et profondeur bornées');
  assert.equal(code('('.repeat(150) + '1' + ')'.repeat(150)), 'syntax');
  assert.equal(ev('ans*2', { ans: 21 }), 42); assert.equal(ev('m+1', { mem: 9 }), 10);
  assert.equal(C.memoryOp(0, 'M+', 5), 5); assert.equal(C.memoryOp(5, 'M-', 2), 3); assert.equal(C.memoryOp(3, 'MC', null), 0); assert.equal(C.memoryOp(3, 'MS', 8), 8); assert.equal(C.memoryOp(3, 'M+', null), 3);
  assert.equal(C.formatNumber(0.1 + 0.2), '0.3'); assert.equal(C.formatNumber(1e20), '1e20'); assert.equal(C.formatNumber(-2.5), '-2.5'); assert.equal(C.formatNumber(1 / 3), '0.333333333333');
  let h = []; for (let i = 0; i < 60; i += 1) h = C.pushHistory(h, { expr: `${i}`, result: `${i}` });
  assert.equal(h.length, C.HISTORY_MAX); assert.equal(h[0].expr, '59'); assert.equal(C.pushHistory(h, h[0]).length, C.HISTORY_MAX);
  assert.ok(!/\beval\b|new Function/.test(readFileSync('features/tools/calc.ts', 'utf8').replace(/\/\/.*$/gm, '')), 'jamais eval');
});

await test('convertisseur : facteurs exacts, aller-retour, températures', () => {
  assert.equal(U.convert('length', 'km', 'm', 1), 1000); near(U.convert('length', 'in', 'cm', 1), 2.54); near(U.convert('length', 'mi', 'km', 1), 1.609344);
  near(U.convert('length', 'ft', 'in', 1), 12); near(U.convert('length', 'yd', 'ft', 1), 3); near(U.convert('mass', 'lb', 'g', 1), 453.59237); near(U.convert('mass', 'lb', 'oz', 1), 16);
  assert.equal(U.convert('time', 'h', 'min', 1), 60); near(U.convert('time', 'd', 'h', 1), 24); near(U.convert('time', 'wk', 'd', 1), 7);
  near(U.convert('speed', 'kmh', 'ms', 36), 10); near(U.convert('speed', 'mph', 'kmh', 1), 1.609344); near(U.convert('area', 'ha', 'm2', 1), 10000); near(U.convert('area', 'km2', 'ha', 1), 100);
  near(U.convert('volume', 'l', 'ml', 1), 1000); near(U.convert('volume', 'm3', 'l', 1), 1000); near(U.convert('volume', 'l', 'cm3', 1), 1000); near(U.convert('volume', 'galus', 'l', 1), 3.785411784);
  near(U.convert('area', 'acre', 'm2', 1), 4046.8564224); near(U.convert('area', 'ft2', 'in2', 1), 144); near(U.convert('area', 'mi2', 'acre', 1), 640);
  assert.equal(U.convert('data', 'kib', 'b', 1), 1024); assert.equal(U.convert('data', 'gb', 'mb', 1), 1000); assert.equal(U.convert('data', 'b', 'bit', 1), 8); near(U.convert('data', 'gib', 'mib', 1), 1024);
  assert.equal(U.convert('temperature', 'c', 'k', 0), 273.15); near(U.convert('temperature', 'c', 'f', 100), 212); near(U.convert('temperature', 'f', 'c', 32), 0); near(U.convert('temperature', 'f', 'c', -40), -40);
  near(U.convert('temperature', 'k', 'c', 0), -273.15); assert.equal(U.convert('temperature', 'c', 'f', -300), null); assert.equal(U.convert('length', 'm', 'xx', 1), null); assert.equal(U.convert('length', 'm', 'km', NaN), null);
  for (const q of U.QUANTITY_LIST) {
    const ids = U.QUANTITIES[q].units.map((u) => u.id);
    assert.equal(new Set(ids).size, ids.length, `ids uniques ${q}`);
    for (const a of ids) for (const b of ids) for (const v of [1, 37.5, 1234.5678]) {
      const back = U.convert(q, b, a, U.convert(q, a, b, v));
      near(back, v, 1e-12);
    }
  }
  assert.equal(U.formatValue(0.1 + 0.2), '0.3'); assert.equal(U.formatValue(1e15), '1e15');
});

await test('tableau périodique : 118 éléments cohérents', () => {
  const E = P.ELEMENTS;
  assert.equal(E.length, 118); assert.deepEqual(E.map((e) => e.z), Array.from({ length: 118 }, (_, i) => i + 1));
  assert.equal(new Set(E.map((e) => e.sym)).size, 118, 'symboles uniques'); assert.equal(new Set(E.map((e) => e.en)).size, 118, 'noms anglais uniques'); assert.equal(new Set(E.map((e) => e.fr)).size, 118, 'noms français uniques');
  for (const e of E) { assert.match(e.sym, /^[A-Z][a-z]?$/, e.sym); assert.ok(P.FAMILIES.includes(e.family), e.sym); }
  const by = (s) => E.find((e) => e.sym === s);
  assert.equal(by('H').z, 1); assert.equal(by('C').mass, 12.011); assert.equal(by('O').mass, 15.999); assert.equal(by('Fe').z, 26); assert.equal(by('Au').z, 79); assert.equal(by('U').z, 92); assert.equal(by('Og').z, 118);
  assert.equal(by('Na').family, 'alkali'); assert.equal(by('Cl').family, 'halogen'); assert.equal(by('Ne').family, 'noble'); assert.equal(by('Si').family, 'metalloid'); assert.equal(by('La').family, 'lanthanide'); assert.equal(by('Pu').family, 'actinide'); assert.equal(by('Fe').family, 'transition');
  assert.equal(by('Tc').massKind, 'number'); assert.equal(by('Og').mass, null); assert.equal(by('Og').massKind, 'none');
  for (const e of E) if (e.massKind === 'standard') assert.ok(e.mass > 0 && e.mass < 250);
  // masse atomique croissante avec Z, aux inversions classiques près (Ar/K, Co/Ni, Te/I, Th/Pa, U/Np, Pu/Am)
  const known = E.filter((e) => e.mass !== null); let inv = [];
  for (let i = 1; i < known.length; i += 1) if (known[i].mass < known[i - 1].mass) inv.push(known[i].sym);
  assert.deepEqual(inv, ['K', 'Ni', 'I', 'Pa', 'Np', 'Am'], `inversions ${inv}`);
  assert.deepEqual(P.gridPos(1), { row: 1, col: 1 }); assert.deepEqual(P.gridPos(2), { row: 1, col: 18 }); assert.deepEqual(P.gridPos(5), { row: 2, col: 13 }); assert.deepEqual(P.gridPos(26), { row: 4, col: 8 });
  assert.deepEqual(P.gridPos(57), { row: 8, col: 3 }); assert.deepEqual(P.gridPos(71), { row: 8, col: 17 }); assert.deepEqual(P.gridPos(72), { row: 6, col: 4 }); assert.deepEqual(P.gridPos(86), { row: 6, col: 18 });
  assert.deepEqual(P.gridPos(89), { row: 9, col: 3 }); assert.deepEqual(P.gridPos(104), { row: 7, col: 4 }); assert.deepEqual(P.gridPos(118), { row: 7, col: 18 });
  const cells = new Set(E.map((e) => { const p = P.gridPos(e.z); return `${p.row},${p.col}`; })); assert.equal(cells.size, 118, 'aucune case en double');
  assert.equal(P.periodOf(1), 1); assert.equal(P.periodOf(18), 3); assert.equal(P.periodOf(55), 6); assert.equal(P.periodOf(118), 7);
  assert.equal(P.searchElements('fer')[0].sym, 'Fe'); assert.equal(P.searchElements('79')[0].sym, 'Au'); assert.equal(P.searchElements('he')[0].sym, 'He'); assert.equal(P.searchElements('zzz').length, 0); assert.equal(P.searchElements('').length, 118); assert.equal(P.searchElements('hélium')[0].sym, 'He');
});

await test('éditeur d’équations : chaque gabarit est lu par le lecteur du lot c1', () => {
  assert.equal(new Set(L.TEMPLATES.map((t) => t.id)).size, L.TEMPLATES.length);
  for (const t of L.TEMPLATES) {
    assert.ok(L.TEMPLATE_GROUPS.includes(t.group), t.id);
    const src = t.latex.replace('¦', 'x');
    const r = parseMath(src);
    assert.deepEqual(r.unsupported, [], `${t.id} : ${r.unsupported}`); assert.ok(r.nodes.length > 0, t.id);
    assert.deepEqual(L.checkBalance(src), [], t.id);
  }
  assert.deepEqual(L.insertTemplate('', { start: 0, end: 0 }, '\\frac{¦}{}'), { text: '\\frac{}{}', cursor: 6 });
  assert.deepEqual(L.insertTemplate('a+b', { start: 2, end: 3 }, '\\sqrt{¦}'), { text: 'a+\\sqrt{b}', cursor: 9 });
  assert.deepEqual(L.insertTemplate('x', { start: 99, end: 99 }, '\\pi '), { text: 'x\\pi ', cursor: 5 });
  assert.deepEqual(L.insertTemplate('ab', { start: 1, end: 1 }, '\\alpha '), { text: 'a\\alpha b', cursor: 8 });
  assert.deepEqual(L.checkBalance('\\frac{1}{2'), ['braces']); assert.deepEqual(L.checkBalance('}{'), ['braces']); assert.deepEqual(L.checkBalance('\\left( x'), ['left_right']); assert.deepEqual(L.checkBalance('\\begin{pmatrix} 1'), ['environments']); assert.deepEqual(L.checkBalance('\\{ x \\}'), []);
  assert.ok(parseMath('\\frac{a}{b}+\\sqrt{x^{2}}').nodes.length > 0);
});

await test('tableau blanc : traits, gomme, annuler/rétablir, sérialisation', () => {
  const s = (id, pts, width = 4) => ({ id, color: 'ink', width, pts });
  let b = D.emptyBoard();
  b = D.addStroke(b, s('a', [[0, 0], [10, 10], [20, 20.04]])); b = D.addStroke(b, s('b', [[100, 100], [120, 100]]));
  assert.equal(b.strokes.length, 2); assert.deepEqual(b.strokes[0].pts[2], [20, 20]); assert.equal(D.addStroke(b, s('x', [])), b);
  b = D.undo(b); assert.equal(b.strokes.length, 1); assert.equal(b.undone.length, 1); b = D.redo(b); assert.equal(b.strokes.length, 2); assert.equal(b.undone.length, 0);
  b = D.undo(b); b = D.addStroke(b, s('c', [[5, 5]])); assert.equal(b.undone.length, 0, 'nouveau trait vide la pile de rétablissement');
  assert.equal(D.undo(D.emptyBoard()).strokes.length, 0); assert.equal(D.redo(D.emptyBoard()).strokes.length, 0);
  const e1 = D.eraseAt(b, [5, 5], 6); assert.deepEqual(e1.strokes.map((x) => x.id), []); const b2 = D.addStroke(b, s('d', [[300, 300], [310, 300]])); assert.deepEqual(D.eraseAt(b2, [5, 5], 6).strokes.map((x) => x.id), ['d']); assert.equal(D.redo(e1).strokes.length, 1, 'gomme annulable'); assert.equal(D.eraseAt(b, [500, 500], 6), b);
  const e2 = D.eraseAt(b, [10, 10], 3); assert.ok(!e2.strokes.some((x) => x.id === 'a')); assert.deepEqual(D.undo(D.clearBoard(b)).strokes.length, 0);
  const cl = D.clearBoard(b); assert.equal(cl.strokes.length, 0); assert.equal(D.redo(cl).strokes.length, 1);
  assert.match(D.pathD([[0, 0], [10, 10], [20, 0]]), /^M0 0Q10 10 15 5L20 0$/); assert.match(D.pathD([[1, 1]]), /^M1 1l/); assert.equal(D.pathD([]), '');
  const json = D.serialize(b.strokes); assert.deepEqual(D.deserialize(json), b.strokes);
  assert.deepEqual(D.deserialize('not json'), []); assert.deepEqual(D.deserialize('{"a":1}'), []); assert.deepEqual(D.deserialize(null), []);
  assert.deepEqual(D.deserialize(JSON.stringify([{ id: 'z', color: 'ink', width: 2, pts: [[1, 'x']] }, { id: 'ok', color: 'ink', width: 2, pts: [[1, 2]] }])).map((x) => x.id), ['ok']);
  let big = D.emptyBoard(); for (let i = 0; i < D.MAX_STROKES + 20; i += 1) big = D.addStroke(big, s(`s${i}`, [[i, i]])); assert.equal(big.strokes.length, D.MAX_STROKES);
});

await test('Pomodoro : machine à états', () => {
  const p = PM.DEFAULT_PREFS; let s = PM.initialState(p);
  assert.equal(PM.remaining(s, 0), 25 * 60000); s = PM.start(s, 1000); assert.equal(PM.remaining(s, 61000), 24 * 60000); assert.equal(PM.isDone(s, 1000 + 25 * 60000), true); assert.equal(PM.isDone(s, 1000 + 25 * 60000 - 1), false);
  s = PM.pause(s, 61000); assert.equal(s.running, false); assert.equal(PM.remaining(s, 999999), 24 * 60000); s = PM.start(s, 100000); assert.equal(s.endsAt, 100000 + 24 * 60000);
  const seq = []; let st = PM.initialState(p);
  for (let i = 0; i < 9; i += 1) { seq.push(`${st.phase}${st.round}`); st = PM.nextPhase(st, p); }
  assert.deepEqual(seq, ['focus1', 'short1', 'focus2', 'short2', 'focus3', 'short3', 'focus4', 'long4', 'focus1']);
  assert.equal(PM.nextPhase({ ...PM.initialState(p), phase: 'short' }, p).remainingMs, 25 * 60000); assert.equal(PM.reset(PM.start(PM.initialState(p), 0), p).running, false);
  assert.deepEqual(PM.sanitizePrefs({ focusMin: 1000, shortMin: -5, longMin: NaN, cycles: 3.4 }), { focusMin: 90, shortMin: 1, longMin: 15, cycles: 3 }); assert.deepEqual(PM.sanitizePrefs({}), PM.DEFAULT_PREFS);
  assert.equal(PM.formatClock(25 * 60000), '25:00'); assert.equal(PM.formatClock(59001), '01:00'); assert.equal(PM.formatClock(-5), '00:00'); assert.equal(PM.formatClock(61000), '01:01');
});

await test('mode audio : transports, découpage, file de lecture', async () => {
  const un = new S.UnavailableSpeechTransport(); assert.equal(await un.isAvailable(), false); assert.deepEqual(await un.voices(), []);
  await assert.rejects(() => un.speak({ text: 'a', rate: 1, voiceId: null, lang: 'fr' }), S.SpeechUnavailableError);
  assert.deepEqual(S.chunkText('  '), []); assert.deepEqual(S.chunkText('Un. Deux ! Trois ?'), ['Un.', 'Deux !', 'Trois ?']);
  const long = S.chunkText('mot '.repeat(200), 100); assert.ok(long.length > 1 && long.every((c) => c.length <= 100)); assert.equal(long.join(' ').replace(/\s+/g, ' '), ('mot '.repeat(200)).trim());
  assert.deepEqual(S.sanitizeSpeechPrefs({ rate: 9, voiceId: '' }), { rate: 2, voiceId: null }); assert.deepEqual(S.sanitizeSpeechPrefs({ rate: 0.1, voiceId: 'v' }), { rate: 0.5, voiceId: 'v' }); assert.deepEqual(S.sanitizeSpeechPrefs({ rate: 'x' }), S.DEFAULT_SPEECH_PREFS);
  const q0 = new S.SpeechQueue(un); q0.load('Bonjour. Salut.'); await q0.play(); assert.equal(q0.snapshot().status, 'unavailable');
  const spoken = []; const fake = { kind: 'simulation', isAvailable: async () => true, voices: async () => [], stop() {}, speak: async (u) => { spoken.push([u.text, u.rate, u.voiceId]); } };
  const q = new S.SpeechQueue(fake, { rate: 1.5, voiceId: 'v1' }); q.load('Un. Deux. Trois.'); assert.deepEqual(q.snapshot(), { status: 'idle', index: 0, total: 3 });
  await q.play(); assert.deepEqual(spoken, [['Un.', 1.5, 'v1'], ['Deux.', 1.5, 'v1'], ['Trois.', 1.5, 'v1']]); assert.equal(q.snapshot().status, 'finished');
  q.setPrefs({ rate: 1, voiceId: null }); await q.play(); assert.equal(spoken.length, 6, 'relecture depuis le début'); assert.equal(spoken[3][1], 1);
  const sim = new S.SimulatedSpeechTransport(1000); const qs = new S.SpeechQueue(sim); qs.load('Une phrase. Une autre phrase.'); await qs.play(); assert.equal(qs.snapshot().status, 'finished');
  const slow = new S.SimulatedSpeechTransport(0.01); const qp = new S.SpeechQueue(slow); const seen = []; qp.subscribe((x) => seen.push(x.status)); qp.load('Première. Deuxième.'); const run = qp.play();
  await new Promise((r) => setTimeout(r, 10)); qp.pause(); await run; assert.equal(qp.snapshot().status, 'paused'); assert.equal(qp.snapshot().index, 0, 'reprend à la phrase interrompue');
  qp.stop(); assert.equal(qp.snapshot().status, 'idle'); assert.ok(seen.includes('playing'));
  assert.ok(!/from '(react|react-native|expo)/.test(readFileSync('features/tools/speech.ts', 'utf8')));
});

const db = await createTestDb();
await db.runAsync("INSERT INTO users (id, display_name, country_id, created_at, updated_at) VALUES ('u1', 'Test', 'c_CM', 1, 1)");
await db.runAsync("INSERT INTO users (id, display_name, country_id, created_at, updated_at) VALUES ('u2', 'Autre', 'c_CM', 1, 1)");
const scalar = async (sql, p = []) => Object.values(await db.getFirstAsync(sql, p))[0];

await test('migrations 60-61, seed du glossaire idempotent et non relu, userTables', async () => {
  assert.deepEqual(MIGRATIONS.filter((m) => m.version >= 60 && m.version < 70).map((m) => m.version), [60, 61]);
  for (const t of ['c3_calc_history', 'c3_boards', 'c3_equations', 'c3_prefs', 'c3_pomodoro', 'c3_glossary']) assert.ok(await db.getFirstAsync('SELECT name FROM sqlite_master WHERE name = ?', [t]), t);
  assert.equal(await scalar('SELECT COUNT(*) FROM c3_glossary'), G.GLOSSARY_IDS.length); assert.equal(await scalar('SELECT COUNT(*) FROM c3_glossary WHERE reviewed = 0'), G.GLOSSARY_IDS.length);
  const { module_c3 } = await import('../db/modules/wp_c3.ts');
  await module_c3.seeds[0].run(db, 5); await module_c3.seeds[0].run(db, 6); assert.equal(await scalar('SELECT COUNT(*) FROM c3_glossary'), G.GLOSSARY_IDS.length);
  const row = await db.getFirstAsync("SELECT term_i18n FROM c3_glossary WHERE id = 'c3_gl_force'"); assert.deepEqual(Object.keys(JSON.parse(row.term_i18n)).sort(), ['ar', 'en', 'fr', 'pt']);
  assert.equal(module_c3.userTables.length, 5); for (const t of module_c3.userTables) assert.equal(t.where, 'user_id = ?');
  for (const k of ['c3_boards', 'c3_equations', 'c3_prefs', 'c3_calc_history', 'c3_pomodoro']) assert.ok(module_c3.conflicts[k], k);
  const gl = await R.loadGlossary(db); assert.equal(gl.length, G.GLOSSARY_IDS.length);
  const f = G.filterGlossary(gl, 'fr', 'ener', null); assert.deepEqual(f.map((e) => e.id), ['c3_gl_energy']); assert.equal(G.filterGlossary(gl, 'fr', 'zzzz', null).length, 0);
  assert.ok(G.filterGlossary(gl, 'en', '', 'math').every((e) => e.category === 'math')); assert.equal(G.filterGlossary(gl, 'ar', '', null).length, gl.length);
});

await test('dépôt : historique, brouillons, équations, préférences, Pomodoro, isolation', async () => {
  for (let i = 0; i < 55; i += 1) await R.addHistory(db, 'u1', { expr: `${i}+1`, result: `${i + 1}` });
  const h = await R.loadHistory(db, 'u1'); assert.equal(h.length, 50); assert.equal(h[0].expr, '54+1'); assert.deepEqual(await R.loadHistory(db, 'u2'), []);
  await R.clearHistory(db, 'u1'); assert.equal((await R.loadHistory(db, 'u1')).length, 0);
  const strokes = [{ id: 'a', color: 'ink', width: 4, pts: [[1, 2], [3, 4]] }];
  const id = await R.saveBoard(db, 'u1', null, 'Maths', D.serialize(strokes)); assert.deepEqual((await R.getBoard(db, 'u1', id)).strokes, strokes);
  await R.saveBoard(db, 'u1', id, 'Maths 2', '[]'); assert.equal((await R.getBoard(db, 'u1', id)).title, 'Maths 2'); assert.equal((await R.listBoards(db, 'u1')).length, 1);
  assert.equal(await R.getBoard(db, 'u2', id), null); await R.saveBoard(db, 'u2', id, 'vol', '[]'); assert.equal((await R.getBoard(db, 'u1', id)).title, 'Maths 2', 'un autre utilisateur ne peut pas écraser');
  await R.deleteRow(db, 'u2', 'c3_boards', id); assert.equal((await R.listBoards(db, 'u1')).length, 1); await R.deleteRow(db, 'u1', 'c3_boards', id); assert.equal((await R.listBoards(db, 'u1')).length, 0);
  const eid = await R.saveEquation(db, 'u1', null, 'Pythagore', 'a^{2}+b^{2}=c^{2}'); assert.deepEqual((await R.listEquations(db, 'u1')).map((e) => e.latex), ['a^{2}+b^{2}=c^{2}']); await R.saveEquation(db, 'u1', eid, 'P', 'x'); assert.equal((await R.listEquations(db, 'u1'))[0].latex, 'x');
  assert.equal(await R.getPref(db, 'u1', 'calc_mode', 'deg'), 'deg'); await R.setPref(db, 'u1', 'calc_mode', 'rad'); await R.setPref(db, 'u1', 'calc_mode', 'deg'); await R.setPref(db, 'u1', 'calc_mode', 'rad');
  assert.equal(await R.getPref(db, 'u1', 'calc_mode', 'deg'), 'rad'); assert.equal(await scalar("SELECT COUNT(*) FROM c3_prefs WHERE key = 'calc_mode'"), 1); assert.equal(await R.getPref(db, 'u2', 'calc_mode', 'deg'), 'deg');
  await R.recordFocus(db, 'u1', 25, 5000); await R.recordFocus(db, 'u1', 25, 9000); await R.recordFocus(db, 'u1', 25, 100);
  assert.deepEqual(await R.focusStats(db, 'u1', 1000), { sessions: 2, minutes: 50 }); assert.deepEqual(await R.focusStats(db, 'u2', 0), { sessions: 0, minutes: 0 });
  assert.ok(await scalar("SELECT COUNT(*) FROM sync_queue WHERE entity LIKE 'c3_%'") > 0, 'changements mis en file de synchro');
});

await test('i18n : mêmes clés en 4 langues, textes complets, aucun texte vide', () => {
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
  const ref = flat(getMessages('fr').wp_c3).sort();
  for (const l of ['en', 'ar', 'pt']) assert.deepEqual(flat(getMessages(l).wp_c3).sort(), ref, l);
  const walk = (o) => Object.values(o).forEach((v) => (typeof v === 'object' ? walk(v) : assert.ok(String(v).trim().length > 0)));
  for (const l of ['fr', 'en', 'ar', 'pt']) walk(getMessages(l).wp_c3);
  const w = getMessages('fr').wp_c3;
  for (const id of G.GLOSSARY_IDS) assert.ok(w.gloss[id] && w.glossDef[id], id);
  for (const f of P.FAMILIES) assert.ok(w.pFamilies[f], f); for (const q of U.QUANTITY_LIST) assert.ok(w.uQuantity[q], q);
  for (const g of L.TEMPLATE_GROUPS) assert.ok(w.eqGroups[g], g); for (const c of D.PEN_COLORS) assert.ok(w.boardColors[c], c);
  for (const c of ['empty', 'syntax', 'div0', 'domain', 'overflow', 'unknown_name']) assert.ok(w.calcErr[c], c);
  for (const l of ['fr', 'en', 'ar', 'pt']) { const x = getMessages(l).wp_c3; assert.ok(x.pMassKind.standard && x.pMassKind.number && x.pMassKind.none && x.aState.unavailable); for (const k of ['{v}']) assert.ok(x.calcResult.includes(k)); assert.ok(x.uResult.includes('{from}') && x.pmRound.includes('{total}') && x.aProgress.includes('{n}')); }
});

await test('couverture, hub, routes et documents du lot', async () => {
  const cov = JSON.parse(readFileSync('docs/coverage/c3.json', 'utf8')).rules; const tree = readFileSync('docs/arborescence.md', 'utf8');
  assert.ok(cov.length >= 6); for (const r of cov) assert.ok(tree.includes(r.match), `règle sans ligne : ${r.match}`);
  assert.equal(cov.find((r) => r.match === 'Lecture vocale des cours').blocked, true);
  const files = ['index', 'calc', 'equation', 'board', 'periodic', 'units', 'glossary', 'pomodoro', 'audio'].map((f) => `app/tools/${f}.tsx`);
  for (const f of [...files, 'docs/api/c3.md', 'docs/integration/c3.md', 'features/tools/ui.tsx', 'features/tools/repository.ts']) assert.ok(existsSync(f), f);
  const { entries_c3 } = await import('../features/hub/entries/c3.ts');
  for (const e of entries_c3) assert.ok(existsSync(`app${e.route}${e.route === '/tools' ? '/index' : ''}.tsx`), e.route);
  assert.equal(new Set(entries_c3.map((e) => e.id)).size, entries_c3.length);
  for (const f of ['calc', 'units', 'periodic', 'latexBuilder', 'draw', 'pomodoro', 'speech', 'glossary']) assert.ok(!/from '(react|react-native|expo)/.test(readFileSync(`features/tools/${f}.ts`, 'utf8')), `${f} doit rester pur`);
  const allowed = /from '(react|react-native|expo-router|expo-sqlite|react-native-svg|@expo\/vector-icons\/Ionicons|\.\.?\/)/;
  for (const f of files) for (const line of readFileSync(f, 'utf8').split('\n').filter((l) => l.startsWith('import '))) assert.ok(allowed.test(line), `${f}: ${line}`);
});

console.log(`${n} tests du lot c3 réussis`);
