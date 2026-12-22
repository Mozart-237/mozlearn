// Validateur / linter LaTeX pur : structure (accolades, environnements, $), commandes non gérées.
// Utilisable par scripts/validate-pack.mjs et par l'importeur de packs.
import { parseLatex } from './parse';

export type Issue = { code: string; message: string; line: number; col: number };
export type ValidationReport = {
  ok: boolean; // aucune erreur structurelle
  errors: Issue[];
  warnings: Issue[];
  unsupported: { name: string; count: number }[];
  stats: { chars: number; blocks: number; formulas: number; headings: number };
};

function locate(src: string, idx: number): { line: number; col: number } {
  let line = 1;
  let last = -1;
  for (let k = 0; k < idx && k < src.length; k += 1) {
    if (src[k] === '\n') {
      line += 1;
      last = k;
    }
  }
  return { line, col: idx - last };
}

export function validateLatex(source: string, opts: { strictUnsupported?: boolean } = {}): ValidationReport {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const add = (list: Issue[], code: string, message: string, idx: number) => list.push({ code, message, ...locate(source, idx) });
  const src = typeof source === 'string' ? source : '';
  if (typeof source !== 'string') add(errors, 'not_string', 'le contenu LaTeX doit être une chaîne', 0);

  const braces: number[] = [];
  const envs: { name: string; idx: number }[] = [];
  let leftRight = 0;
  let dollars: number | null = null;
  let displayDollar: number | null = null;
  let bracketOpen: number | null = null;
  let parenOpen: number | null = null;

  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (c === '%') {
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (c === '\\') {
      const rest = src.slice(i + 1, i + 40);
      if (rest.startsWith('begin{') || rest.startsWith('end{')) {
        const isBegin = rest.startsWith('begin{');
        const close = src.indexOf('}', i);
        if (close < 0) {
          add(errors, 'bad_env', `\\${isBegin ? 'begin' : 'end'}{ sans accolade fermante`, i);
          break;
        }
        const name = src.slice(i + (isBegin ? 7 : 5), close);
        if (isBegin) envs.push({ name, idx: i });
        else {
          const top = envs.pop();
          if (!top) add(errors, 'env_unopened', `\\end{${name}} sans \\begin`, i);
          else if (top.name !== name) {
            add(errors, 'env_mismatch', `\\end{${name}} ne ferme pas \\begin{${top.name}} (ligne ${locate(src, top.idx).line})`, i);
          }
        }
        i = close;
        continue;
      }
      if (/^left(?![A-Za-z])/.test(rest)) leftRight += 1;
      else if (/^right(?![A-Za-z])/.test(rest)) leftRight -= 1;
      else if (rest[0] === '[') {
        if (bracketOpen !== null) add(errors, 'display_nested', '\\[ imbriqué', i);
        bracketOpen = i;
      } else if (rest[0] === ']') {
        if (bracketOpen === null) add(errors, 'display_unopened', '\\] sans \\[', i);
        bracketOpen = null;
      } else if (rest[0] === '(') {
        parenOpen = i;
      } else if (rest[0] === ')') {
        if (parenOpen === null) add(errors, 'inline_unopened', '\\) sans \\(', i);
        parenOpen = null;
      }
      i += 1; // saute le caractère échappé (\{ \} \$ \%…)
      continue;
    }
    if (c === '{') braces.push(i);
    else if (c === '}') {
      if (braces.length === 0) add(errors, 'brace_unopened', 'accolade « } » sans « { »', i);
      else braces.pop();
    } else if (c === '$') {
      if (src[i + 1] === '$') {
        displayDollar = displayDollar === null ? i : null;
        i += 1;
      } else dollars = dollars === null ? i : null;
    }
  }
  for (const b of braces) add(errors, 'brace_unclosed', 'accolade « { » jamais fermée', b);
  for (const e of envs) add(errors, 'env_unclosed', `\\begin{${e.name}} jamais fermé`, e.idx);
  if (leftRight !== 0) add(errors, 'left_right', leftRight > 0 ? '\\left sans \\right' : '\\right sans \\left', 0);
  if (dollars !== null) add(errors, 'dollar_unclosed', 'formule « $ » non fermée', dollars);
  if (displayDollar !== null) add(errors, 'display_dollar_unclosed', 'formule « $$ » non fermée', displayDollar);
  if (bracketOpen !== null) add(errors, 'display_unclosed', '\\[ non fermé', bracketOpen);
  if (parenOpen !== null) add(errors, 'inline_unclosed', '\\( non fermé', parenOpen);

  const doc = parseLatex(src);
  const unsupported = Object.entries(doc.unsupported)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  for (const u of unsupported) {
    const at = src.indexOf(u.name.startsWith('\\') ? u.name.split(' ')[0] : u.name.replace('env:', ''));
    add(opts.strictUnsupported ? errors : warnings, 'unsupported', `non géré : ${u.name} (×${u.count}) — affiché en texte`, Math.max(0, at));
  }
  for (const w of doc.warnings) {
    // les avertissements du parseur doublonnent souvent les erreurs structurelles : on ne garde que les autres
    if (/accolade|non fermé|inattendu|sans/.test(w) && errors.length) continue;
    warnings.push({ code: 'parser', message: w, line: 0, col: 0 });
  }

  let formulas = 0;
  let headings = 0;
  const walk = (list: typeof doc.blocks) => {
    for (const b of list) {
      if (b.t === 'math') formulas += 1;
      if (b.t === 'h') headings += 1;
      if (b.t === 'box') walk(b.blocks);
      if (b.t === 'p') formulas += b.v.filter((x) => x.t === 'math').length;
    }
  };
  walk(doc.blocks);
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    unsupported,
    stats: { chars: src.length, blocks: doc.blocks.length, formulas, headings },
  };
}
