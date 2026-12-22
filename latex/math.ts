// Parseur de formules LaTeX (mode math) → arbre. Ne lève jamais d'exception ; ne perd aucun contenu :
// une commande inconnue est conservée sous forme de nœud `unknown` et signalée dans `unsupported`.
import {
  ACCENTS, BIG_OPS, BINARY, BLACKBOARD, DELIMS, FUNCTIONS, GREEK, LIMIT_WORDS, MATRIX_ENVS, ORDINARY, RELATIONS, SPACES,
  type SymKind,
} from './symbols';

export type AccentKind = 'vec' | 'overline' | 'hat' | 'tilde' | 'dot' | 'ddot' | 'underline';

export type MathNode =
  | { t: 'sym'; v: string; k: SymKind }
  | { t: 'text'; v: string; bold?: boolean }
  | { t: 'fn'; v: string }
  | { t: 'frac'; n: MathNode[]; d: MathNode[] }
  | { t: 'sqrt'; x: MathNode[]; idx?: MathNode[] }
  | { t: 'script'; base: MathNode[]; sup?: MathNode[]; sub?: MathNode[] }
  | { t: 'bigop'; v: string; limits: boolean; word: boolean; lower?: MathNode[]; upper?: MathNode[] }
  | { t: 'accent'; kind: AccentKind; x: MathNode[] }
  | { t: 'matrix'; rows: MathNode[][][]; left: string; right: string; align: 'c' | 'l' }
  | { t: 'delim'; left: string; right: string; x: MathNode[] }
  | { t: 'box'; x: MathNode[] }
  | { t: 'space'; w: number }
  | { t: 'br' }
  | { t: 'unknown'; cmd: string };

export type MathResult = { nodes: MathNode[]; unsupported: string[]; warnings: string[] };

const MAX_DEPTH = 40;
const ACCENT_KIND: Record<string, AccentKind> = {
  vec: 'vec', overrightarrow: 'vec', overline: 'overline', bar: 'overline', hat: 'hat', widehat: 'hat', tilde: 'tilde',
  widetilde: 'tilde', dot: 'dot', ddot: 'ddot', underline: 'underline',
};
const SIZERS = new Set(['big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr']);

class MathParser {
  i = 0;
  depth = 0;
  guard = 0;
  unsupported: string[] = [];
  warnings: string[] = [];
  readonly s: string;
  constructor(s: string) {
    this.s = s;
  }

  eof(): boolean {
    return this.i >= this.s.length;
  }
  skipWs() {
    while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i += 1;
  }
  warn(m: string) {
    if (this.warnings.length < 50) this.warnings.push(m);
  }

  readCmd(): string {
    // this.i est juste après l'antislash
    const m = /^[A-Za-z]+\*?/.exec(this.s.slice(this.i, this.i + 40));
    if (m) {
      this.i += m[0].length;
      return m[0].endsWith('*') ? m[0].slice(0, -1) : m[0];
    }
    const c = this.s[this.i] ?? '';
    this.i += c ? 1 : 0;
    return c;
  }

  rawGroup(): string | null {
    this.skipWs();
    if (this.s[this.i] !== '{') return null;
    let level = 0;
    const start = this.i + 1;
    while (this.i < this.s.length) {
      const c = this.s[this.i];
      if (c === '\\') this.i += 1;
      else if (c === '{') level += 1;
      else if (c === '}') {
        level -= 1;
        if (level === 0) {
          const out = this.s.slice(start, this.i);
          this.i += 1;
          return out;
        }
      }
      this.i += 1;
    }
    this.warn('accolade fermante manquante');
    return this.s.slice(start);
  }

  optArg(): string | null {
    this.skipWs();
    if (this.s[this.i] !== '[') return null;
    const end = this.s.indexOf(']', this.i);
    if (end < 0) return null;
    const v = this.s.slice(this.i + 1, end);
    this.i = end + 1;
    return v;
  }

  // Un « argument » TeX : {…} ou une seule commande/caractère
  arg(): MathNode[] {
    this.skipWs();
    if (this.eof()) return [];
    const c = this.s[this.i];
    if (c === '{') {
      this.i += 1;
      const x = this.seq({ brace: true });
      if (this.s[this.i] === '}') this.i += 1;
      else this.warn('accolade fermante manquante');
      return x;
    }
    return this.atom();
  }

  seq(f: { brace?: boolean; right?: boolean; cell?: boolean }): MathNode[] {
    const out: MathNode[] = [];
    this.depth += 1;
    if (this.depth > MAX_DEPTH) {
      this.depth -= 1;
      out.push({ t: 'text', v: this.s.slice(this.i) });
      this.i = this.s.length;
      this.warn('imbrication trop profonde');
      return out;
    }
    while (!this.eof()) {
      this.guard += 1;
      if (this.guard > this.s.length * 6 + 200) {
        this.i = this.s.length;
        break;
      }
      const c = this.s[this.i];
      if (c === '}') {
        if (f.brace) break;
        this.i += 1;
        this.warn('accolade fermante en trop');
        continue;
      }
      if (c === '&') {
        if (f.cell) break;
        this.i += 1;
        out.push({ t: 'space', w: 0.5 });
        continue;
      }
      if (c === '%') {
        while (!this.eof() && this.s[this.i] !== '\n') this.i += 1;
        continue;
      }
      if (/\s/.test(c)) {
        this.i += 1;
        continue;
      }
      if (c === '\\') {
        const save = this.i;
        this.i += 1;
        const name = this.readCmd();
        if (name === 'right' && f.right) {
          this.i = save;
          break;
        }
        if (name === '\\') {
          if (f.cell) {
            this.i = save;
            break;
          }
          out.push({ t: 'br' });
          continue;
        }
        if (name === 'end' && f.cell) {
          this.i = save;
          break;
        }
        this.i = save;
      }
      const atom = this.atom();
      this.withScripts(atom, out);
    }
    this.depth -= 1;
    return mergeSyms(out);
  }

  withScripts(atom: MathNode[], out: MathNode[]) {
    let sup: MathNode[] | undefined;
    let sub: MathNode[] | undefined;
    for (;;) {
      this.skipWs();
      const c = this.s[this.i];
      if (c === '^') {
        this.i += 1;
        sup = [...(sup ?? []), ...this.arg()];
      } else if (c === '_') {
        this.i += 1;
        sub = [...(sub ?? []), ...this.arg()];
      } else if (c === "'") {
        this.i += 1;
        sup = [...(sup ?? []), { t: 'sym', v: '′', k: 'ord' }];
      } else break;
    }
    if (!sup && !sub) {
      out.push(...atom);
      return;
    }
    const last = atom[atom.length - 1];
    if (atom.length === 1 && last.t === 'bigop') {
      out.push({ ...last, lower: sub, upper: sup });
      return;
    }
    if (atom.length === 0) {
      out.push({ t: 'script', base: [], sup, sub });
      return;
    }
    // l'exposant ne s'applique qu'au dernier atome
    out.push(...atom.slice(0, -1), { t: 'script', base: [last], sup, sub });
  }

  atom(): MathNode[] {
    const c = this.s[this.i];
    if (c === undefined) return [];
    if (c === '{') {
      this.i += 1;
      const x = this.seq({ brace: true });
      if (this.s[this.i] === '}') this.i += 1;
      else this.warn('accolade fermante manquante');
      return x;
    }
    if (c === '\\') {
      this.i += 1;
      return this.command(this.readCmd());
    }
    this.i += 1;
    if (/[A-Za-z]/.test(c)) return [{ t: 'sym', v: c, k: 'var' }];
    if (/[0-9.]/.test(c)) return [{ t: 'sym', v: c, k: 'num' }];
    if (c === ',' || c === ';') return [{ t: 'sym', v: c, k: 'punct' }];
    if (c === '(' || c === '[') return [{ t: 'sym', v: c, k: 'open' }];
    if (c === ')' || c === ']') return [{ t: 'sym', v: c, k: 'close' }];
    if (c === '=' || c === '<' || c === '>') return [{ t: 'sym', v: c, k: 'rel' }];
    if (c === '+') return [{ t: 'sym', v: '+', k: 'op' }];
    if (c === '-') return [{ t: 'sym', v: '−', k: 'op' }];
    if (c === '*') return [{ t: 'sym', v: '∗', k: 'op' }];
    if (c === '~') return [{ t: 'space', w: 0.3 }];
    if (c === '^' || c === '_') {
      this.warn('exposant ou indice sans base');
      return [];
    }
    return [{ t: 'sym', v: c, k: 'ord' }];
  }

  command(name: string): MathNode[] {
    if (name in GREEK) return [{ t: 'sym', v: GREEK[name], k: 'var' }];
    if (name in RELATIONS) return [{ t: 'sym', v: RELATIONS[name], k: 'rel' }];
    if (name in BINARY) return [{ t: 'sym', v: BINARY[name], k: 'op' }];
    if (name in ORDINARY) return [{ t: 'sym', v: ORDINARY[name], k: 'ord' }];
    if (name in SPACES) return [{ t: 'space', w: SPACES[name] }];
    if (FUNCTIONS.has(name)) return [{ t: 'fn', v: name }];
    if (name in BIG_OPS) {
      const b = BIG_OPS[name];
      let limits = b.limits;
      const save = this.i;
      this.skipWs();
      if (this.s[this.i] === '\\') {
        this.i += 1;
        const n2 = this.readCmd();
        if (n2 === 'limits') limits = true;
        else if (n2 === 'nolimits') limits = false;
        else this.i = save;
      } else this.i = save;
      return [{ t: 'bigop', v: b.v, limits, word: false }];
    }
    if (LIMIT_WORDS.has(name)) return [{ t: 'bigop', v: name, limits: true, word: true }];
    if (SIZERS.has(name)) {
      this.skipWs();
      return this.atom(); // taille ignorée, délimiteur conservé
    }
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
      const n = this.arg();
      const d = this.arg();
      return [{ t: 'frac', n, d }];
    }
    if (name === 'binom' || name === 'dbinom') {
      const n = this.arg();
      const k = this.arg();
      return [{ t: 'matrix', rows: [[n], [k]], left: '(', right: ')', align: 'c' }];
    }
    if (name === 'sqrt') {
      const idxRaw = this.optArg();
      const idx = idxRaw !== null ? parseMath(idxRaw).nodes : undefined;
      const x = this.arg();
      return [{ t: 'sqrt', x, ...(idx ? { idx } : {}) }];
    }
    if (ACCENTS.has(name)) return [{ t: 'accent', kind: ACCENT_KIND[name], x: this.arg() }];
    if (name === 'boxed') return [{ t: 'box', x: this.arg() }];
    if (name === 'text' || name === 'mbox' || name === 'textrm' || name === 'mathrm' || name === 'mathsf' || name === 'mathtt') {
      const raw = this.rawGroup();
      if (raw === null) return this.arg();
      return [{ t: 'text', v: raw.replace(/\\[ ,;:!]/g, ' ').replace(/\\([%&$#_{}])/g, '$1') }];
    }
    if (name === 'textbf' || name === 'mathbf' || name === 'boldsymbol' || name === 'bm') {
      const raw = this.rawGroup();
      if (raw === null) return this.arg();
      if (/[\\^_{]/.test(raw)) return parseMath(raw).nodes;
      return [{ t: 'text', v: raw, bold: true }];
    }
    if (name === 'mathit') return this.arg();
    if (name === 'mathcal' || name === 'mathscr' || name === 'mathfrak') return this.arg();
    if (name === 'mathbb') {
      const raw = this.rawGroup();
      if (raw === null) return this.arg();
      return [{ t: 'sym', v: [...raw].map((ch) => BLACKBOARD[ch] ?? ch).join(''), k: 'ord' }];
    }
    if (name === 'operatorname') {
      const raw = this.rawGroup();
      return [{ t: 'fn', v: (raw ?? '').replace(/\\/g, '') }];
    }
    if (name === 'pmod') return [{ t: 'text', v: '(mod ' }, ...this.arg(), { t: 'text', v: ')' }];
    if (name === 'bmod' || name === 'mod') return [{ t: 'space', w: 0.3 }, { t: 'text', v: 'mod' }, { t: 'space', w: 0.3 }];
    if (name === 'substack') {
      const raw = this.rawGroup() ?? '';
      const inner = parseMath(`\\begin{matrix}${raw}\\end{matrix}`);
      this.unsupported.push(...inner.unsupported);
      return inner.nodes;
    }
    if (['displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle', 'limits', 'nolimits', 'nonumber', 'notag', 'qedhere', 'mathop'].includes(name)) return [];
    if (name === 'label' || name === 'tag' || name === 'hspace' || name === 'phantom' || name === 'vphantom') {
      this.rawGroup();
      return [];
    }
    if (name === 'left') {
      const l = this.delimiter();
      const x = this.seq({ right: true });
      let r = '';
      const save = this.i;
      if (this.s[this.i] === '\\') {
        this.i += 1;
        if (this.readCmd() === 'right') r = this.delimiter();
        else {
          this.i = save;
          this.warn('\\left sans \\right');
        }
      } else this.warn('\\left sans \\right');
      return [{ t: 'delim', left: l, right: r, x }];
    }
    if (name === 'right') {
      this.warn('\\right sans \\left');
      return [{ t: 'sym', v: this.delimiter(), k: 'close' }];
    }
    if (name === 'begin') return this.environment();
    if (name === 'end') {
      this.rawGroup();
      this.warn('\\end sans \\begin');
      return [];
    }
    // symboles d'échappement : \{ \} \% \& \$ \# \_ \| \\ etc.
    if (name === '{' || name === '}') return [{ t: 'sym', v: name, k: name === '{' ? 'open' : 'close' }];
    if (name === '|') return [{ t: 'sym', v: '‖', k: 'ord' }];
    if (name.length === 1 && !/[A-Za-z]/.test(name)) return name ? [{ t: 'sym', v: name, k: 'ord' }] : [];
    this.unsupported.push('\\' + name);
    return [{ t: 'unknown', cmd: name }];
  }

  delimiter(): string {
    this.skipWs();
    const c = this.s[this.i];
    if (c === undefined) return '';
    if (c === '\\') {
      this.i += 1;
      const n = this.readCmd();
      return n in DELIMS ? DELIMS[n] : n === '|' ? '‖' : '';
    }
    this.i += 1;
    return c === '.' ? '' : c;
  }

  environment(): MathNode[] {
    const env = (this.rawGroup() ?? '').trim();
    const spec = MATRIX_ENVS[env] ?? MATRIX_ENVS[env.replace(/\*$/, '')];
    if (!spec) {
      this.unsupported.push('env:' + env);
      const x = this.seq({ cell: true });
      this.endEnv(env);
      return x;
    }
    if (env === 'array') this.rawGroup();
    const rows: MathNode[][][] = [];
    let row: MathNode[][] = [];
    for (let guard = 0; guard < 5000; guard += 1) {
      const cell = this.seq({ cell: true });
      this.skipWs();
      if (this.s[this.i] === '&') {
        row.push(cell);
        this.i += 1;
      } else if (this.s.startsWith('\\\\', this.i)) {
        row.push(cell);
        rows.push(row);
        row = [];
        this.i += 2;
        this.optArg();
      } else {
        if (this.s.startsWith('\\end', this.i)) {
          row.push(cell);
          if (!(row.length === 1 && row[0].length === 0)) rows.push(row);
          this.endEnv(env);
        } else {
          row.push(cell);
          rows.push(row);
          this.warn(`environnement « ${env} » non fermé`);
        }
        break;
      }
    }
    return [{ t: 'matrix', rows, left: spec.left, right: spec.right, align: spec.align }];
  }

  endEnv(env: string) {
    if (!this.s.startsWith('\\end', this.i)) return;
    this.i += 4;
    const got = (this.rawGroup() ?? '').trim();
    if (got !== env) this.warn(`\\end{${got}} ne correspond pas à \\begin{${env}}`);
  }
}

// Fusionne les lettres/chiffres consécutifs pour alléger l'arbre
function mergeSyms(nodes: MathNode[]): MathNode[] {
  const out: MathNode[] = [];
  for (const n of nodes) {
    const p = out[out.length - 1];
    if (p && p.t === 'sym' && n.t === 'sym' && p.k === n.k && (n.k === 'var' || n.k === 'num')) {
      out[out.length - 1] = { t: 'sym', v: p.v + n.v, k: n.k };
    } else out.push(n);
  }
  return out;
}

export function parseMath(src: string): MathResult {
  const p = new MathParser(src);
  let nodes: MathNode[] = [];
  try {
    nodes = p.seq({});
    while (!p.eof()) {
      // accolade orpheline restante
      p.i += 1;
      nodes.push(...p.seq({}));
    }
  } catch {
    nodes = [{ t: 'text', v: src }];
    p.warn('formule illisible : affichée telle quelle');
  }
  return { nodes, unsupported: p.unsupported, warnings: p.warnings };
}

// ---------- Projection en texte lisible (recherche, accessibilité, repli) ----------
const SUPER: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', '′': '′' };
const SUBS: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', i: 'ᵢ', k: 'ₖ', n: 'ₙ', m: 'ₘ', p: 'ₚ', x: 'ₓ' };

function script(raw: string, table: Record<string, string>, mark: string): string {
  const txt = raw.replace(/ /g, '');
  if (txt && [...txt].every((c) => table[c])) return [...txt].map((c) => table[c]).join('');
  return txt.length <= 1 ? mark + txt : `${mark}(${txt})`;
}

export function mathToPlain(nodes: MathNode[]): string {
  let out = '';
  for (const n of nodes) {
    switch (n.t) {
      case 'sym': out += n.k === 'rel' || (n.k === 'op' && n.v !== '′') ? ` ${n.v} ` : n.v; break;
      case 'text': out += n.v; break;
      case 'fn': out += n.v + ' '; break;
      case 'frac': {
        const a = mathToPlain(n.n);
        const b = mathToPlain(n.d);
        out += `(${a})/(${b})`;
        break;
      }
      case 'sqrt': out += n.idx ? `${script(mathToPlain(n.idx), SUPER, '^')}√(${mathToPlain(n.x)})` : `√(${mathToPlain(n.x)})`; break;
      case 'script': {
        out += mathToPlain(n.base);
        if (n.sub) out += script(mathToPlain(n.sub), SUBS, '_');
        if (n.sup) out += script(mathToPlain(n.sup), SUPER, '^');
        break;
      }
      case 'bigop': {
        out += n.word ? n.v : n.v;
        if (n.lower) out += `_(${mathToPlain(n.lower)})`;
        if (n.upper) out += `^(${mathToPlain(n.upper)})`;
        out += ' ';
        break;
      }
      case 'accent': {
        const x = mathToPlain(n.x);
        out += n.kind === 'vec' ? `${x}⃗` : n.kind === 'overline' ? `${x}̅` : n.kind === 'underline' ? x : x;
        break;
      }
      case 'matrix': out += `${n.left}${n.rows.map((r) => r.map((c) => mathToPlain(c)).join(', ')).join('; ')}${n.right}`; break;
      case 'delim': out += `${n.left}${mathToPlain(n.x)}${n.right}`; break;
      case 'box': out += mathToPlain(n.x); break;
      case 'space': out += n.w > 0.15 ? ' ' : ''; break;
      case 'br': out += ' '; break;
      case 'unknown': out += n.cmd; break;
    }
  }
  return out.replace(/ {2,}/g, ' ').trim();
}
