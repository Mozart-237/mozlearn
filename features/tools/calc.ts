// Lot c3 : calculatrice scientifique. Parseur à descente récursive maison : jamais d'eval, aucune dépendance.
export type AngleMode = 'deg' | 'rad';
export type CalcErrorCode = 'empty' | 'syntax' | 'div0' | 'domain' | 'overflow' | 'unknown_name';
export class CalcError extends Error {
  code: CalcErrorCode;
  constructor(code: CalcErrorCode, message: string = code) { super(message); this.code = code; }
}

type Tok = { k: 'num'; v: number } | { k: 'id'; v: string } | { k: 'op'; v: string };

const MAX_LEN = 500;
const MAX_DEPTH = 100;

export function tokenize(src: string): Tok[] {
  if (src.length > MAX_LEN) throw new CalcError('syntax');
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, ' pi ').replace(/√/g, ' sqrt ');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i += 1; continue; }
    if (/[0-9.,]/.test(c)) {
      let j = i; let seenDot = false;
      while (j < s.length && /[0-9.,]/.test(s[j])) { if (s[j] === '.' || s[j] === ',') { if (seenDot) throw new CalcError('syntax'); seenDot = true; } j += 1; }
      const txt = s.slice(i, j).replace(',', '.');
      if (txt === '.') throw new CalcError('syntax');
      let numTxt = txt;
      // exposant scientifique : 1e5, 2.5E-3 (seulement si des chiffres suivent)
      const m = /^[eE]([+-]?\d+)/.exec(s.slice(j));
      if (m) { numTxt += `e${m[1]}`; j += m[0].length; }
      out.push({ k: 'num', v: Number(numTxt) });
      i = j; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j += 1;
      out.push({ k: 'id', v: s.slice(i, j).toLowerCase() });
      i = j; continue;
    }
    if ('+-*/^!%(),'.includes(c)) { out.push({ k: 'op', v: c }); i += 1; continue; }
    throw new CalcError('syntax');
  }
  return out;
}

const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };

export function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new CalcError('domain');
  if (n > 170) throw new CalcError('overflow');
  let r = 1;
  for (let i = 2; i <= n; i += 1) r *= i;
  return r;
}

const snap = (x: number) => (Math.abs(x) < 1e-14 ? 0 : x);

type Fn = (x: number, mode: AngleMode) => number;
const toRad = (x: number, m: AngleMode) => (m === 'deg' ? (x * Math.PI) / 180 : x);
const fromRad = (x: number, m: AngleMode) => (m === 'deg' ? (x * 180) / Math.PI : x);
const dom = (ok: boolean, v: number) => { if (!ok) throw new CalcError('domain'); return v; };

const FUNCS: Record<string, Fn> = {
  sin: (x, m) => {
    if (m === 'deg' && Number.isInteger(x) && x % 180 === 0) return 0;
    return snap(Math.sin(toRad(x, m)));
  },
  cos: (x, m) => {
    if (m === 'deg' && Number.isInteger(x) && (x - 90) % 180 === 0) return 0;
    return snap(Math.cos(toRad(x, m)));
  },
  tan: (x, m) => {
    if (m === 'deg') {
      if (Number.isInteger(x) && (x - 90) % 180 === 0) throw new CalcError('domain');
      if (Number.isInteger(x) && x % 180 === 0) return 0;
    } else if (Math.abs(Math.cos(x)) < 1e-15) throw new CalcError('domain');
    return snap(Math.tan(toRad(x, m)));
  },
  asin: (x, m) => dom(x >= -1 && x <= 1, fromRad(Math.asin(x), m)),
  acos: (x, m) => dom(x >= -1 && x <= 1, fromRad(Math.acos(x), m)),
  atan: (x, m) => fromRad(Math.atan(x), m),
  sinh: (x) => Math.sinh(x), cosh: (x) => Math.cosh(x), tanh: (x) => Math.tanh(x),
  ln: (x) => dom(x > 0, Math.log(x)),
  log: (x) => dom(x > 0, Math.log10(x)),
  log10: (x) => dom(x > 0, Math.log10(x)),
  log2: (x) => dom(x > 0, Math.log2(x)),
  exp: (x) => Math.exp(x),
  sqrt: (x) => dom(x >= 0, Math.sqrt(x)),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  floor: (x) => Math.floor(x), ceil: (x) => Math.ceil(x), round: (x) => Math.round(x),
  fact: (x) => factorial(x),
};
export const FUNCTION_NAMES = Object.keys(FUNCS);

type Ctx = { toks: Tok[]; pos: number; mode: AngleMode; ans: number; mem: number; depth: number };

const peek = (c: Ctx) => c.toks[c.pos];
const isOp = (t: Tok | undefined, v: string) => !!t && t.k === 'op' && t.v === v;

function expr(c: Ctx): number {
  let v = term(c);
  for (;;) {
    const t = peek(c);
    if (isOp(t, '+')) { c.pos += 1; v += term(c); }
    else if (isOp(t, '-')) { c.pos += 1; v -= term(c); }
    else return v;
  }
}
function startsOperand(t: Tok | undefined): boolean {
  return !!t && (t.k === 'num' || t.k === 'id' || isOp(t, '('));
}
function term(c: Ctx): number {
  let v = unary(c);
  for (;;) {
    const t = peek(c);
    if (isOp(t, '*')) { c.pos += 1; v *= unary(c); }
    else if (isOp(t, '/')) { c.pos += 1; const d = unary(c); if (d === 0) throw new CalcError('div0'); v /= d; }
    else if (startsOperand(t)) v *= unary(c); // multiplication implicite : 2pi, 3(4+1)
    else return v;
  }
}
function unary(c: Ctx): number {
  const t = peek(c);
  if (isOp(t, '-')) { c.pos += 1; return -unary(c); }
  if (isOp(t, '+')) { c.pos += 1; return unary(c); }
  return power(c);
}
function power(c: Ctx): number {
  const base = postfix(c);
  if (isOp(peek(c), '^')) {
    c.pos += 1;
    const e = unary(c); // associatif à droite, accepte -
    if (base === 0 && e < 0) throw new CalcError('div0');
    const r = Math.pow(base, e);
    if (Number.isNaN(r)) throw new CalcError('domain');
    return r;
  }
  return base;
}
function postfix(c: Ctx): number {
  let v = primary(c);
  for (;;) {
    const t = peek(c);
    if (isOp(t, '!')) { c.pos += 1; v = factorial(v); }
    else if (isOp(t, '%')) { c.pos += 1; v /= 100; }
    else return v;
  }
}
function primary(c: Ctx): number {
  c.depth += 1;
  if (c.depth > MAX_DEPTH) throw new CalcError('syntax');
  try {
    const t = c.toks[c.pos];
    if (!t) throw new CalcError('syntax');
    c.pos += 1;
    if (t.k === 'num') return t.v;
    if (isOp(t, '(')) {
      const v = expr(c);
      if (!isOp(peek(c), ')')) throw new CalcError('syntax');
      c.pos += 1;
      return v;
    }
    if (t.k === 'id') {
      if (t.v === 'ans') return c.ans;
      if (t.v === 'm') return c.mem;
      if (t.v in CONSTS) return CONSTS[t.v];
      const f = FUNCS[t.v];
      if (!f) throw new CalcError('unknown_name', t.v);
      let arg: number;
      if (isOp(peek(c), '(')) {
        c.pos += 1; arg = expr(c);
        if (!isOp(peek(c), ')')) throw new CalcError('syntax');
        c.pos += 1;
      } else arg = power(c); // « sin 30 », « sqrt 9 »
      return f(arg, c.mode);
    }
    throw new CalcError('syntax');
  } finally { c.depth -= 1; }
}

export function evaluate(src: string, opts: { mode?: AngleMode; ans?: number; mem?: number } = {}): number {
  if (!src.trim()) throw new CalcError('empty');
  const c: Ctx = { toks: tokenize(src), pos: 0, mode: opts.mode ?? 'deg', ans: opts.ans ?? 0, mem: opts.mem ?? 0, depth: 0 };
  const v = expr(c);
  if (c.pos < c.toks.length) throw new CalcError('syntax');
  if (!Number.isFinite(v)) throw new CalcError('overflow');
  return v === 0 ? 0 : v;
}

/** Affichage : 12 chiffres significatifs, notation scientifique hors de [1e-6, 1e15). */
export function formatNumber(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-6) return Number(v.toPrecision(12)).toExponential().replace('e+', 'e');
  return String(Number(v.toPrecision(12)));
}

export type Memory = number;
export type MemoryOp = 'MC' | 'M+' | 'M-' | 'MS';
export function memoryOp(mem: Memory, op: MemoryOp, value: number | null): Memory {
  switch (op) {
    case 'MC': return 0;
    case 'MS': return value ?? mem;
    case 'M+': return value === null ? mem : mem + value;
    case 'M-': return value === null ? mem : mem - value;
  }
}

export type HistoryItem = { expr: string; result: string };
export const HISTORY_MAX = 50;
export function pushHistory(list: HistoryItem[], item: HistoryItem): HistoryItem[] {
  if (list[0] && list[0].expr === item.expr && list[0].result === item.result) return list;
  return [item, ...list].slice(0, HISTORY_MAX);
}
