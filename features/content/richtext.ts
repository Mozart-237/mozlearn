import { parseMath, toUnicode, type MathNode } from './math';

// Mini-langage des cours (écrit par les auteurs) :
//   # Titre   ## Sous-titre   - puce   > encadré « à retenir »
//   **gras**  *italique*  $formule$ dans une phrase  $$formule$$ sur sa propre ligne
//   \$ pour un vrai symbole dollar.

export type Inline =
  | { t: 'text'; v: string; bold?: boolean; italic?: boolean }
  | { t: 'math'; v: string };

export type Block =
  | { t: 'h'; level: 1 | 2; v: Inline[] }
  | { t: 'p'; v: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'note'; v: Inline[] }
  | { t: 'math'; nodes: MathNode[] };

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  let bold = false;
  let italic = false;
  const flush = () => {
    if (buf) out.push({ t: 'text', v: buf, ...(bold ? { bold } : {}), ...(italic ? { italic } : {}) });
    buf = '';
  };
  let i = 0;
  while (i < src.length) {
    if (src.startsWith('\\$', i)) {
      buf += '$';
      i += 2;
    } else if (src[i] === '$') {
      const end = findClosingDollar(src, i + 1);
      if (end === -1) {
        buf += '$';
        i += 1;
      } else {
        flush();
        out.push({ t: 'math', v: toUnicode(parseMath(src.slice(i + 1, end))) });
        i = end + 1;
      }
    } else if (src.startsWith('**', i)) {
      flush();
      bold = !bold;
      i += 2;
    } else if (src[i] === '*') {
      flush();
      italic = !italic;
      i += 1;
    } else {
      buf += src[i];
      i += 1;
    }
  }
  flush();
  return out;
}

function findClosingDollar(src: string, from: number): number {
  for (let j = from; j < src.length; j += 1) {
    if (src[j] === '\\') {
      j += 1;
    } else if (src[j] === '$') {
      return j;
    }
  }
  return -1;
}

export function parseRichText(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: Inline[][] = [];

  const flushPara = () => {
    if (para.length) blocks.push({ t: 'p', v: parseInline(para.join(' ')) });
    para = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ t: 'ul', items: list });
    list = [];
  };
  const flushAll = () => {
    flushPara();
    flushList();
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      flushAll();
    } else if (line.startsWith('$$')) {
      flushAll();
      let body = line.slice(2);
      if (body.endsWith('$$')) {
        body = body.slice(0, -2);
      } else {
        while (i + 1 < lines.length) {
          i += 1;
          const next = lines[i];
          const end = next.indexOf('$$');
          if (end !== -1) {
            body += ' ' + next.slice(0, end);
            break;
          }
          body += ' ' + next;
        }
      }
      blocks.push({ t: 'math', nodes: parseMath(body.trim()) });
    } else if (line.startsWith('## ')) {
      flushAll();
      blocks.push({ t: 'h', level: 2, v: parseInline(line.slice(3)) });
    } else if (line.startsWith('# ')) {
      flushAll();
      blocks.push({ t: 'h', level: 1, v: parseInline(line.slice(2)) });
    } else if (line.startsWith('> ')) {
      flushAll();
      blocks.push({ t: 'note', v: parseInline(line.slice(2)) });
    } else if (/^[-•] /.test(line)) {
      flushPara();
      list.push(parseInline(line.slice(2)));
    } else {
      flushList();
      para.push(line);
    }
  }
  flushAll();
  return blocks;
}

// Texte sans mise en forme (pour les listes et aperçus)
export function inlineToPlain(src: string): string {
  return parseInline(src).map((s) => s.v).join('');
}
