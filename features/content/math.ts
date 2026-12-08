// Formules mathématiques : sous-ensemble de LaTeX, sans dépendance, hors ligne.
// Supporte : \frac{a}{b}, \sqrt{x}, \sqrt[n]{x}, ^ et _, lettres grecques, opérateurs usuels, \text{...}.

export type MathNode =
  | { t: 'text'; v: string }
  | { t: 'frac'; n: MathNode[]; d: MathNode[] }
  | { t: 'sqrt'; x: MathNode[]; idx?: MathNode[] }
  | { t: 'sup'; x: MathNode[] }
  | { t: 'sub'; x: MathNode[] };

const SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ',
  mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω',
  Delta: 'Δ', Gamma: 'Γ', Omega: 'Ω', Sigma: 'Σ', Pi: 'Π', Phi: 'Φ', Theta: 'Θ',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼',
  infty: '∞', to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftrightarrow: '⇔',
  in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
  sum: '∑', prod: '∏', int: '∫', partial: '∂', nabla: '∇', degree: '°', circ: '°',
  ldots: '…', dots: '…', cdots: '⋯', angle: '∠', perp: '⟂', parallel: '∥',
  lim: 'lim', sin: 'sin', cos: 'cos', tan: 'tan', ln: 'ln', log: 'log', exp: 'exp', max: 'max', min: 'min',
};
const SPACES: Record<string, string> = { ',': ' ', ';': ' ', ':': ' ', '!': '', quad: '  ', qquad: '    ' };
const IGNORED = new Set(['left', 'right', 'displaystyle', 'mathrm', 'mathbf', 'big', 'Big']);

const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ', k: 'ᵏ', m: 'ᵐ', t: 'ᵗ',
};
const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', i: 'ᵢ', n: 'ₙ', x: 'ₓ', k: 'ₖ', m: 'ₘ', p: 'ₚ',
};

const MAX_DEPTH = 12;

class Parser {
  pos = 0;
  s: string;
  constructor(source: string) {
    this.s = source;
  }

  parse(depth: number, stopAtBrace: boolean): MathNode[] {
    const out: MathNode[] = [];
    let buf = '';
    const flush = () => {
      if (buf) out.push({ t: 'text', v: buf });
      buf = '';
    };
    while (this.pos < this.s.length) {
      const c = this.s[this.pos];
      if (c === '}' && stopAtBrace) break;
      if (c === '}') { this.pos += 1; continue; } // accolade orpheline : ignorée
      if (c === '{') {
        this.pos += 1;
        flush();
        if (depth < MAX_DEPTH) out.push(...this.parse(depth + 1, true));
        if (this.s[this.pos] === '}') this.pos += 1;
      } else if (c === '^' || c === '_') {
        this.pos += 1;
        flush();
        const arg = this.argument(depth);
        if (arg.length > 0) out.push(c === '^' ? { t: 'sup', x: arg } : { t: 'sub', x: arg });
      } else if (c === '\\') {
        this.pos += 1;
        flush();
        this.command(out, depth);
      } else {
        buf += c;
        this.pos += 1;
      }
    }
    flush();
    return out;
  }

  // Argument d'un exposant/indice : {…}, une commande ou un seul caractère
  argument(depth: number): MathNode[] {
    while (this.s[this.pos] === ' ') this.pos += 1;
    const c = this.s[this.pos];
    if (c === undefined) return [];
    if (c === '{') {
      this.pos += 1;
      const inner = depth < MAX_DEPTH ? this.parse(depth + 1, true) : [];
      if (this.s[this.pos] === '}') this.pos += 1;
      return inner;
    }
    if (c === '\\') {
      this.pos += 1;
      const tmp: MathNode[] = [];
      this.command(tmp, depth);
      return tmp;
    }
    this.pos += 1;
    return [{ t: 'text', v: c }];
  }

  group(depth: number): MathNode[] {
    while (this.s[this.pos] === ' ') this.pos += 1;
    if (this.s[this.pos] !== '{') return this.argument(depth);
    return this.argument(depth);
  }

  rawGroup(): string {
    while (this.s[this.pos] === ' ') this.pos += 1;
    if (this.s[this.pos] !== '{') return '';
    this.pos += 1;
    let level = 1;
    let text = '';
    while (this.pos < this.s.length) {
      const c = this.s[this.pos];
      this.pos += 1;
      if (c === '{') level += 1;
      if (c === '}') {
        level -= 1;
        if (level === 0) break;
      }
      text += c;
    }
    return text;
  }

  command(out: MathNode[], depth: number) {
    const rest = this.s.slice(this.pos);
    const m = /^[a-zA-Z]+/.exec(rest);
    if (!m) {
      const c = this.s[this.pos];
      if (c === undefined) return;
      this.pos += 1;
      if (c in SPACES) out.push({ t: 'text', v: SPACES[c] });
      else if (c === '\\') out.push({ t: 'text', v: ' ' });
      else out.push({ t: 'text', v: c }); // \{ \} \% \$ \_ ...
      return;
    }
    const name = m[0];
    this.pos += name.length;
    if (name === 'frac' || name === 'dfrac') {
      const n = this.group(depth);
      const d = this.group(depth);
      out.push({ t: 'frac', n, d });
    } else if (name === 'sqrt') {
      let idx: MathNode[] | undefined;
      if (this.s[this.pos] === '[') {
        const end = this.s.indexOf(']', this.pos);
        if (end > this.pos) {
          idx = [{ t: 'text', v: this.s.slice(this.pos + 1, end) }];
          this.pos = end + 1;
        }
      }
      out.push({ t: 'sqrt', x: this.group(depth), idx });
    } else if (name === 'text' || name === 'textbf' || name === 'mathrm') {
      const raw = this.rawGroup();
      if (raw) out.push({ t: 'text', v: raw });
    } else if (name in SPACES) {
      out.push({ t: 'text', v: SPACES[name] });
    } else if (IGNORED.has(name)) {
      // ignoré
    } else if (name in SYMBOLS) {
      out.push({ t: 'text', v: SYMBOLS[name] });
    } else {
      out.push({ t: 'text', v: name }); // commande inconnue : on garde le mot
    }
  }
}

export function parseMath(src: string): MathNode[] {
  return new Parser(src.slice(0, 2000)).parse(0, false);
}

function mapAll(text: string, table: Record<string, string>): string | null {
  let out = '';
  for (const ch of text) {
    const r = table[ch];
    if (r === undefined) return null;
    out += r;
  }
  return out;
}

function isSimple(text: string): boolean {
  return /^[\p{L}\p{N}.,π]*$/u.test(text) && text.length <= 3;
}

// Version « une seule ligne » : fonctionne partout, y compris dans une phrase
export function toUnicode(nodes: MathNode[]): string {
  let out = '';
  for (const n of nodes) {
    if (n.t === 'text') out += n.v;
    else if (n.t === 'frac') {
      const a = toUnicode(n.n);
      const b = toUnicode(n.d);
      out += `${isSimple(a) ? a : `(${a})`}/${isSimple(b) ? b : `(${b})`}`;
    } else if (n.t === 'sqrt') {
      const x = toUnicode(n.x);
      const root = n.idx ? toUnicode(n.idx) : '';
      const prefix = root ? (mapAll(root, SUP) ?? `${root}`) : '';
      out += `${prefix}√${isSimple(x) ? x : `(${x})`}`;
    } else if (n.t === 'sup') {
      const x = toUnicode(n.x);
      out += mapAll(x, SUP) ?? `^(${x})`;
    } else {
      const x = toUnicode(n.x);
      out += mapAll(x, SUB) ?? `_(${x})`;
    }
  }
  return out;
}

export function mathToUnicode(src: string): string {
  return toUnicode(parseMath(src));
}
