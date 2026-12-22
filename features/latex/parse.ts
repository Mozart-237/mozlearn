// Lecteur LaTeX léger : texte, sections, listes, encadrés, formules. Pur, sans dépendance, jamais de crash.
import { parseMath, mathToPlain, type MathNode } from './math';
import {
  GREEK, MATH_DISPLAY_ENVS, PASSTHROUGH_ENVS, RELATIONS, BINARY, ORDINARY, TEXT_ENVIRONMENTS_BOX, TEXT_IGNORED, BIG_OPS,
  FUNCTIONS, ACCENTS, SPACES,
} from './symbols';

export type Inline =
  | { t: 'text'; v: string; b?: boolean; i?: boolean; u?: boolean; code?: boolean; raw?: boolean }
  | { t: 'math'; nodes: MathNode[] }
  | { t: 'br' };

export type BoxKind = (typeof TEXT_ENVIRONMENTS_BOX)[number];

export type LatexBlock =
  | { t: 'h'; level: 1 | 2 | 3; v: Inline[] }
  | { t: 'p'; v: Inline[] }
  | { t: 'list'; ordered: boolean; items: Inline[][] }
  | { t: 'math'; nodes: MathNode[] }
  | { t: 'box'; kind: BoxKind; title?: Inline[]; blocks: LatexBlock[] }
  | { t: 'media'; file: string; caption?: string };

export type TocEntry = { level: number; title: string; block: number };

export type LatexDoc = {
  blocks: LatexBlock[];
  toc: TocEntry[];
  unsupported: Record<string, number>;
  warnings: string[];
};

type Style = { b?: boolean; i?: boolean; u?: boolean; code?: boolean };
const SECTIONS: Record<string, 1 | 2 | 3> = { chapter: 1, section: 1, subsection: 2, subsubsection: 3, paragraph: 3, subparagraph: 3 };
const BOX_SET = new Set<string>(TEXT_ENVIRONMENTS_BOX);
const ACCENT_MARKS: Record<string, string> = { "'": '́', '`': '̀', '^': '̂', '"': '̈', '~': '̃', c: '̧' };
const TEXT_SYMBOLS: Record<string, string> = {
  ldots: '…', dots: '…', textellipsis: '…', LaTeX: 'LaTeX', TeX: 'TeX', textbackslash: '\\', S: '§', P: '¶', dag: '†',
  copyright: '©', oe: 'œ', OE: 'Œ', ae: 'æ', AE: 'Æ', ss: 'ß', o: 'ø', O: 'Ø', euro: '€', textdegree: '°', degree: '°',
  qed: '∎', textbullet: '•', guillemotleft: '«', guillemotright: '»', og: '« ', fg: ' »', today: '', textit: '',
};
const LIST_ENVS = new Set(['itemize', 'enumerate', 'description']);

class TextParser {
  i = 0;
  guard = 0;
  unsupported: Record<string, number> = {};
  warnings: string[] = [];
  readonly s: string;
  constructor(s: string) {
    this.s = s;
  }

  eof() {
    return this.i >= this.s.length;
  }
  count(name: string) {
    this.unsupported[name] = (this.unsupported[name] ?? 0) + 1;
  }
  warn(m: string) {
    if (this.warnings.length < 80) this.warnings.push(m);
  }
  addMathIssues(r: { unsupported: string[]; warnings: string[] }) {
    for (const u of r.unsupported) this.count(u);
    for (const w of r.warnings) this.warn('formule : ' + w);
  }
  tick(): boolean {
    this.guard += 1;
    if (this.guard > this.s.length * 8 + 500) {
      this.i = this.s.length;
      return false;
    }
    return true;
  }

  readCmd(): string {
    const m = /^[A-Za-z]+\*?/.exec(this.s.slice(this.i, this.i + 40));
    if (m) {
      this.i += m[0].length;
      return m[0].endsWith('*') ? m[0].slice(0, -1) : m[0];
    }
    const c = this.s[this.i] ?? '';
    if (c) this.i += 1;
    return c;
  }
  skipSpaces() {
    while (this.i < this.s.length && /[ \t]/.test(this.s[this.i])) this.i += 1;
  }
  rawGroup(): string | null {
    let j = this.i;
    while (j < this.s.length && /\s/.test(this.s[j])) j += 1;
    if (this.s[j] !== '{') return null;
    this.i = j;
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
  rawOpt(): string | null {
    let j = this.i;
    while (j < this.s.length && /[ \t]/.test(this.s[j])) j += 1;
    if (this.s[j] !== '[') return null;
    const end = this.s.indexOf(']', j);
    if (end < 0) return null;
    this.i = end + 1;
    return this.s.slice(j + 1, end);
  }
  skipArgs(spec: string) {
    for (const k of spec) {
      if (k === 'g') this.rawGroup();
      else this.rawOpt();
    }
  }
  inlineOf(src: string, style: Style): Inline[] {
    const p = new TextParser(src);
    const out: Inline[] = [];
    p.scan('brace', style, out, true);
    for (const [k, v] of Object.entries(p.unsupported)) this.unsupported[k] = (this.unsupported[k] ?? 0) + v;
    this.warnings.push(...p.warnings.slice(0, 10));
    return out;
  }
  mathInline(src: string): Inline {
    const r = parseMath(src);
    this.addMathIssues(r);
    return { t: 'math', nodes: r.nodes };
  }

  // Lit du texte et des commandes en ligne. mode 'block' : s'arrête (sans consommer) devant un élément de bloc.
  scan(mode: 'block' | 'brace', style0: Style, out: Inline[], toEof = false): 'par' | 'stop' | 'end' {
    let style = { ...style0 };
    let buf = '';
    const push = (v: string) => {
      if (!v) return;
      const last = out[out.length - 1];
      if (last && last.t === 'text' && !last.raw && !!last.b === !!style.b && !!last.i === !!style.i && !!last.u === !!style.u && !!last.code === !!style.code) {
        last.v += v;
      } else out.push({ t: 'text', v, ...(style.b ? { b: true } : {}), ...(style.i ? { i: true } : {}), ...(style.u ? { u: true } : {}), ...(style.code ? { code: true } : {}) });
    };
    const flush = () => {
      if (buf) push(buf.replace(/[ \t\n]+/g, ' '));
      buf = '';
    };
    while (!this.eof()) {
      if (!this.tick()) break;
      const c = this.s[this.i];
      if (c === '}') {
        if (mode === 'brace' && !toEof) {
          this.i += 1;
          break;
        }
        this.i += 1;
        this.warn('accolade fermante en trop');
        continue;
      }
      if (c === '{') {
        flush();
        this.i += 1;
        const inner: Inline[] = [];
        const save = this.i;
        this.scan('brace', style, inner);
        if (this.i === save && this.eof()) this.warn('accolade fermante manquante');
        out.push(...inner);
        continue;
      }
      if (c === '\n') {
        // ligne vide = fin de paragraphe
        const m = /^\n[ \t]*\n\s*/.exec(this.s.slice(this.i));
        if (m && mode === 'block') {
          flush();
          this.i += m[0].length;
          return 'par';
        }
        buf += ' ';
        this.i += 1;
        continue;
      }
      if (c === '$') {
        flush();
        if (this.s[this.i + 1] === '$') {
          if (mode === 'block') return 'stop';
          const end = this.s.indexOf('$$', this.i + 2);
          const body = end < 0 ? this.s.slice(this.i + 2) : this.s.slice(this.i + 2, end);
          this.i = end < 0 ? this.s.length : end + 2;
          out.push(this.mathInline(body));
          continue;
        }
        let j = this.i + 1;
        while (j < this.s.length && this.s[j] !== '$') j += this.s[j] === '\\' ? 2 : 1;
        if (j >= this.s.length) {
          this.warn('« $ » non fermé');
          buf += '$';
          this.i += 1;
          continue;
        }
        out.push(this.mathInline(this.s.slice(this.i + 1, j)));
        this.i = j + 1;
        continue;
      }
      if (c === '-' && this.s.startsWith('---', this.i)) { buf += '—'; this.i += 3; continue; }
      if (c === '-' && this.s.startsWith('--', this.i)) { buf += '–'; this.i += 2; continue; }
      if (c === '`' && this.s.startsWith('``', this.i)) { buf += '“'; this.i += 2; continue; }
      if (c === "'" && this.s.startsWith("''", this.i)) { buf += '”'; this.i += 2; continue; }
      if (c === '~') { buf += ' '; this.i += 1; continue; }
      if (c === '&') { buf += ' '; this.i += 1; continue; }
      if (c === '\\') {
        const save = this.i;
        this.i += 1;
        const name = this.readCmd();
        const handled = this.command(name, mode, style, out, flush, (v) => (buf += v), (s) => (style = s), save);
        if (handled === 'stop') return 'stop';
        continue;
      }
      buf += c;
      this.i += 1;
    }
    flush();
    return 'end';
  }

  command(
    name: string, mode: 'block' | 'brace', style: Style, out: Inline[], flush: () => void, add: (v: string) => void,
    setStyle: (s: Style) => void, save: number,
  ): 'stop' | void {
    const blockLevel =
      name === 'begin' || name === 'end' || name === 'item' || name in SECTIONS || name === 'includegraphics' || name === 'caption' ||
      name === '[' || name === 'par' || name === 'maketitle';
    if (mode === 'block' && blockLevel) {
      flush();
      this.i = save;
      return 'stop';
    }
    switch (name) {
      case '\\': case 'newline': flush(); out.push({ t: 'br' }); this.skipOptional(); return;
      case '(': {
        flush();
        const end = this.s.indexOf('\\)', this.i);
        const body = end < 0 ? this.s.slice(this.i) : this.s.slice(this.i, end);
        this.i = end < 0 ? this.s.length : end + 2;
        out.push(this.mathInline(body));
        return;
      }
      case '[': {
        flush();
        const end = this.s.indexOf('\\]', this.i);
        const body = end < 0 ? this.s.slice(this.i) : this.s.slice(this.i, end);
        this.i = end < 0 ? this.s.length : end + 2;
        out.push(this.mathInline(body));
        return;
      }
      case ',': case ' ': case ';': case ':': case '!': case '/': case '-': case '@': return;
      case '%': case '&': case '$': case '#': case '_': case '{': case '}': add(name); return;
      case 'textbf': case 'bfseries': case 'bf': case 'textit': case 'emph': case 'textsl': case 'itshape': case 'it': case 'em':
      case 'sl': case 'underline': case 'uline': case 'texttt': case 'ttfamily': case 'tt': case 'textsc': case 'textrm':
      case 'textsf': case 'textnormal': case 'textup': case 'mbox': case 'text': case 'rm': case 'sf': case 'rmfamily': case 'sffamily':
      case 'mdseries': case 'upshape': case 'normalfont': case 'scshape': case 'sc': {
        const ns: Style = { ...style };
        if (name === 'textbf' || name === 'bfseries' || name === 'bf') ns.b = true;
        if (['textit', 'emph', 'textsl', 'itshape', 'it', 'em', 'sl'].includes(name)) ns.i = !style.i;
        if (name === 'underline' || name === 'uline') ns.u = true;
        if (name === 'texttt' || name === 'ttfamily' || name === 'tt') ns.code = true;
        if (name === 'rm' || name === 'sf' || name === 'rmfamily' || name === 'sffamily' || name === 'mdseries' || name === 'upshape' || name === 'normalfont') { ns.b = false; ns.i = false; }
        const switchLike = ['bfseries', 'bf', 'itshape', 'it', 'em', 'sl', 'ttfamily', 'tt', 'rm', 'sf', 'rmfamily', 'sffamily', 'mdseries', 'upshape', 'normalfont', 'scshape', 'sc'].includes(name);
        flush();
        if (switchLike) { setStyle(ns); return; }
        const raw = this.rawGroup();
        if (raw === null) {
          this.skipSpaces();
          return;
        }
        out.push(...this.inlineOf(raw, ns));
        return;
      }
      case 'footnote': case 'footnotetext': {
        flush();
        const raw = this.rawGroup() ?? '';
        out.push({ t: 'text', v: ' (', i: true }, ...this.inlineOf(raw, { ...style, i: true }), { t: 'text', v: ')', i: true });
        return;
      }
      case 'textcolor': case 'colorbox': this.rawGroup(); return;
      case 'href': {
        flush();
        const url = this.rawGroup() ?? '';
        const txt = this.rawGroup();
        out.push(...(txt === null ? [{ t: 'text', v: url } as Inline] : this.inlineOf(txt, style)));
        return;
      }
      case 'url': { flush(); out.push({ t: 'text', v: this.rawGroup() ?? '', code: true }); return; }
      case 'ref': case 'eqref': case 'cite': case 'pageref': add(`[${this.rawGroup() ?? ''}]`); return;
      case 'vspace': case 'hspace': this.skipOptional(); this.rawGroup(); return;
      case 'item': case 'par': case 'caption': case 'begin': case 'end': case 'includegraphics': case 'maketitle': {
        // en mode « accolades » : élément de bloc inattendu → conservé comme texte
        if (name === 'par') { add(' '); return; }
        if (name === 'begin' || name === 'end') {
          const env = this.rawGroup() ?? '';
          this.count('env:' + env);
          return;
        }
        if (name === 'caption') { flush(); out.push(...this.inlineOf(this.rawGroup() ?? '', { ...style, i: true })); return; }
        if (name === 'includegraphics') { this.rawOpt(); this.rawGroup(); this.count('\\includegraphics (dans un groupe)'); return; }
        return;
      }
    }
    if (name in SECTIONS) {
      // en mode accolades : titre rendu en gras
      flush();
      this.rawOpt();
      out.push(...this.inlineOf(this.rawGroup() ?? '', { ...style, b: true }));
      return;
    }
    if (name in ACCENT_MARKS) {
      this.skipSpaces();
      let letter = '';
      if (this.s[this.i] === '{') letter = (this.rawGroup() ?? '').slice(0, 1);
      else if (this.s[this.i] !== undefined) { letter = this.s[this.i]; this.i += 1; }
      add((letter + ACCENT_MARKS[name]).normalize('NFC'));
      return;
    }
    if (name in TEXT_SYMBOLS) {
      add(TEXT_SYMBOLS[name]);
      if (/[a-zA-Z]$/.test(TEXT_SYMBOLS[name]) || name.length > 1) this.skipSpaces();
      if (name === 'today') this.count('\\today');
      return;
    }
    if (name in TEXT_IGNORED) {
      this.skipArgs(TEXT_IGNORED[name]);
      return;
    }
    if (name in GREEK || name in RELATIONS || name in BINARY || name in ORDINARY || name in BIG_OPS || FUNCTIONS.has(name) || ACCENTS.has(name) || name in SPACES) {
      flush();
      // symbole utilisé hors formule : rendu comme formule minimale
      let arg = '';
      if (ACCENTS.has(name)) arg = this.rawGroup() !== null ? '' : '';
      out.push(this.mathInline('\\' + name + (arg ? `{${arg}}` : '')));
      return;
    }
    this.count('\\' + name);
    flush();
    out.push({ t: 'text', v: '\\' + name, raw: true });
    add(' ');
  }

  skipOptional() {
    if (this.s[this.i] === '*') this.i += 1;
    this.rawOpt();
  }

  // ---------- blocs ----------
  blocks(untilEnv: string | null): LatexBlock[] {
    const blocks: LatexBlock[] = [];
    const flushPara = (para: Inline[]) => {
      const v = trimInline(para);
      if (v.length) blocks.push({ t: 'p', v });
    };
    while (!this.eof()) {
      if (!this.tick()) break;
      while (!this.eof() && /\s/.test(this.s[this.i])) this.i += 1;
      if (this.eof()) break;
      const para: Inline[] = [];
      const why = this.scan('block', {}, para);
      flushPara(para);
      if (why === 'par') continue;
      if (this.eof()) break;
      const here = this.i;
      if (this.s.startsWith('$$', this.i)) {
        const end = this.s.indexOf('$$', this.i + 2);
        const body = end < 0 ? this.s.slice(this.i + 2) : this.s.slice(this.i + 2, end);
        this.i = end < 0 ? this.s.length : end + 2;
        const r = parseMath(body);
        this.addMathIssues(r);
        blocks.push({ t: 'math', nodes: r.nodes });
        continue;
      }
      if (this.s[this.i] !== '\\') {
        if (this.i === here) this.i += 1;
        continue;
      }
      this.i += 1;
      const name = this.readCmd();
      if (name === '[') {
        const end = this.s.indexOf('\\]', this.i);
        const body = end < 0 ? this.s.slice(this.i) : this.s.slice(this.i, end);
        this.i = end < 0 ? this.s.length : end + 2;
        const r = parseMath(body);
        this.addMathIssues(r);
        blocks.push({ t: 'math', nodes: r.nodes });
      } else if (name in SECTIONS) {
        this.skipOptional();
        const raw = this.rawGroup() ?? '';
        blocks.push({ t: 'h', level: SECTIONS[name], v: this.inlineOf(raw, { b: true }) });
      } else if (name === 'includegraphics') {
        this.rawOpt();
        const file = (this.rawGroup() ?? '').trim();
        blocks.push({ t: 'media', file });
      } else if (name === 'caption') {
        const raw = this.rawGroup() ?? '';
        const last = blocks[blocks.length - 1];
        if (last && last.t === 'media' && !last.caption) last.caption = mathlessPlain(this.inlineOf(raw, {}));
        else blocks.push({ t: 'p', v: this.inlineOf(raw, { i: true }) });
      } else if (name === 'item') {
        // \item hors liste : traité comme une liste implicite
        this.i = here;
        blocks.push(this.list(false, null));
      } else if (name === 'par' || name === 'maketitle') {
        continue;
      } else if (name === 'end') {
        const env = (this.rawGroup() ?? '').trim();
        if (env === untilEnv) return blocks;
        this.warn(`\\end{${env}} sans \\begin correspondant`);
      } else if (name === 'begin') {
        const env = (this.rawGroup() ?? '').trim();
        this.environment(env, blocks);
      } else {
        this.i = here;
        const tmp: Inline[] = [];
        this.scanOne(tmp);
        flushPara(tmp);
      }
    }
    if (untilEnv) this.warn(`environnement « ${untilEnv} » non fermé`);
    return blocks;
  }

  // avance d'au moins une commande en mode accolades-less (sécurité anti-boucle)
  scanOne(out: Inline[]) {
    const save = this.i;
    this.i += 1;
    const name = this.readCmd();
    this.count('\\' + name);
    out.push({ t: 'text', v: '\\' + name, raw: true });
    if (this.i === save) this.i += 1;
  }

  environment(env: string, blocks: LatexBlock[]) {
    const base = env.replace(/\*$/, '');
    if (MATH_DISPLAY_ENVS.includes(env)) {
      const end = this.findEnd(env);
      const body = this.s.slice(this.i, end.start);
      this.i = end.after;
      const wrap = ['align', 'gather', 'eqnarray', 'multline', 'flalign'].includes(base) ? `\\begin{${base === 'multline' || base === 'flalign' ? 'aligned' : base}}${body}\\end{${base === 'multline' || base === 'flalign' ? 'aligned' : base}}` : body;
      const r = parseMath(wrap);
      this.addMathIssues(r);
      blocks.push({ t: 'math', nodes: r.nodes });
      return;
    }
    if (LIST_ENVS.has(env)) {
      blocks.push(this.list(env === 'enumerate', env));
      return;
    }
    if (BOX_SET.has(base)) {
      const title = this.rawOpt();
      const inner = this.blocks(env);
      blocks.push({ t: 'box', kind: base as BoxKind, ...(title !== null ? { title: this.inlineOf(title, {}) } : {}), blocks: inner });
      return;
    }
    if (PASSTHROUGH_ENVS.includes(env)) {
      if (env === 'minipage') this.rawGroup();
      blocks.push(...this.blocks(env));
      return;
    }
    this.count('env:' + env);
    this.rawOpt();
    blocks.push(...this.blocks(env));
  }

  findEnd(env: string): { start: number; after: number } {
    const tag = `\\end{${env}}`;
    const at = this.s.indexOf(tag, this.i);
    if (at < 0) {
      this.warn(`environnement « ${env} » non fermé`);
      return { start: this.s.length, after: this.s.length };
    }
    return { start: at, after: at + tag.length };
  }

  list(ordered: boolean, env: string | null): LatexBlock {
    const items: Inline[][] = [];
    const nested: LatexBlock[] = [];
    void nested;
    while (!this.eof()) {
      if (!this.tick()) break;
      while (!this.eof() && /\s/.test(this.s[this.i])) this.i += 1;
      if (this.s.startsWith('\\end', this.i)) {
        const save = this.i;
        this.i += 4;
        const e = (this.rawGroup() ?? '').trim();
        if (env && e === env) return { t: 'list', ordered, items };
        this.i = save;
        if (!env) return { t: 'list', ordered, items };
        this.i += 4;
        this.warn(`\\end{${e}} inattendu dans une liste`);
        continue;
      }
      if (this.s.startsWith('\\item', this.i)) {
        this.i += 5;
        const label = this.rawOpt();
        const item: Inline[] = label ? [{ t: 'text', v: label + ' ', b: true }] : [];
        this.scanItem(item, env);
        items.push(trimInline(item));
        continue;
      }
      if (this.s.startsWith('\\begin', this.i)) {
        // liste imbriquée ou autre environnement : aplati en un seul item
        const save = this.i;
        this.i += 6;
        const e = (this.rawGroup() ?? '').trim();
        if (LIST_ENVS.has(e)) {
          const sub = this.list(e === 'enumerate', e) as Extract<LatexBlock, { t: 'list' }>;
          for (const it of sub.items) items.push([{ t: 'text', v: '– ' }, ...it]);
          continue;
        }
        this.i = save;
      }
      // texte avant le premier \item
      const tmp: Inline[] = [];
      const before = this.i;
      this.scan('block', {}, tmp);
      if (tmp.length) items.push(trimInline(tmp));
      if (this.i === before) this.i += 1;
    }
    this.warn('liste non fermée');
    return { t: 'list', ordered, items };
  }

  scanItem(item: Inline[], env: string | null) {
    for (;;) {
      this.scan('block', {}, item);
      if (this.eof()) return;
      if (this.s.startsWith('\\item', this.i) || this.s.startsWith('\\end', this.i) || this.s.startsWith('\\begin', this.i)) return;
      if (this.s.startsWith('$$', this.i)) {
        const end = this.s.indexOf('$$', this.i + 2);
        const body = end < 0 ? this.s.slice(this.i + 2) : this.s.slice(this.i + 2, end);
        this.i = end < 0 ? this.s.length : end + 2;
        item.push(this.mathInline(body));
        continue;
      }
      const save = this.i;
      if (this.s[this.i] === '\\') {
        this.i += 1;
        const nm = this.readCmd();
        if (nm === '[') {
          this.i = save + 2;
          const end = this.s.indexOf('\\]', this.i);
          const body = end < 0 ? this.s.slice(this.i) : this.s.slice(this.i, end);
          this.i = end < 0 ? this.s.length : end + 2;
          item.push(this.mathInline(body));
          continue;
        }
        if (nm === 'par') continue;
        this.i = save;
        if (nm === 'includegraphics' || nm === 'caption' || nm in SECTIONS || nm === 'maketitle') {
          this.i = save + 1 + nm.length;
          this.count('\\' + nm + ' (dans une liste)');
          this.rawOpt();
          this.rawGroup();
          continue;
        }
      }
      if (this.i === save) this.i += 1;
    }
    void env;
  }
}

function trimInline(v: Inline[]): Inline[] {
  const out = v.filter((x) => !(x.t === 'text' && x.v === ''));
  while (out.length && out[0].t === 'text' && !out[0].raw) {
    const f = out[0] as Extract<Inline, { t: 'text' }>;
    const tv = f.v.replace(/^\s+/, '');
    if (tv) { out[0] = { ...f, v: tv }; break; }
    out.shift();
  }
  while (out.length) {
    const l = out[out.length - 1];
    if (l.t === 'br') { out.pop(); continue; }
    if (l.t === 'text' && !l.raw) {
      const tv = l.v.replace(/\s+$/, '');
      if (tv) { out[out.length - 1] = { ...l, v: tv }; break; }
      out.pop();
      continue;
    }
    break;
  }
  return out;
}

function mathlessPlain(v: Inline[]): string {
  return inlinePlain(v);
}

export function inlinePlain(v: Inline[]): string {
  return v.map((x) => (x.t === 'text' ? x.v : x.t === 'math' ? mathToPlain(x.nodes) : ' ')).join('').replace(/\s+/g, ' ').trim();
}

function stripComments(src: string): string {
  return src
    .split('\n')
    .map((line) => {
      for (let k = 0; k < line.length; k += 1) {
        if (line[k] === '\\') k += 1;
        else if (line[k] === '%') return line.slice(0, k);
      }
      return line;
    })
    .join('\n');
}

export function parseLatex(source: string): LatexDoc {
  const empty: LatexDoc = { blocks: [], toc: [], unsupported: {}, warnings: [] };
  if (typeof source !== 'string' || !source.trim()) return empty;
  let src = stripComments(source.replace(/\r\n?/g, '\n'));
  const b = src.indexOf('\\begin{document}');
  if (b >= 0) {
    const e = src.indexOf('\\end{document}', b);
    src = src.slice(b + '\\begin{document}'.length, e < 0 ? undefined : e);
  }
  const p = new TextParser(src);
  let blocks: LatexBlock[];
  try {
    blocks = p.blocks(null);
  } catch {
    // dernier filet de sécurité : le texte brut est conservé
    blocks = [{ t: 'p', v: [{ t: 'text', v: src.replace(/\s+/g, ' ').trim() }] }];
    p.warn('lecture partielle : contenu affiché en texte brut');
  }
  const toc: TocEntry[] = [];
  blocks.forEach((bl, idx) => {
    if (bl.t === 'h') toc.push({ level: bl.level, title: inlinePlain(bl.v), block: idx });
  });
  return { blocks, toc, unsupported: p.unsupported, warnings: p.warnings };
}

// ---------- Texte brut (recherche plein texte, aperçu) ----------
export function blockPlain(bl: LatexBlock): string {
  switch (bl.t) {
    case 'h': case 'p': return inlinePlain(bl.v);
    case 'list': return bl.items.map((i) => inlinePlain(i)).join(' ; ');
    case 'math': return mathToPlain(bl.nodes);
    case 'box': return [bl.kind, bl.title ? inlinePlain(bl.title) : '', ...bl.blocks.map(blockPlain)].filter(Boolean).join(' ');
    case 'media': return bl.caption ?? '';
  }
}

export function latexToPlain(source: string): string {
  const doc = parseLatex(source);
  return doc.blocks.map(blockPlain).filter(Boolean).join('\n');
}
