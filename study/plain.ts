// Texte brut des contenus (recherche, aperçus). Pur.
import { latexToPlain } from '../latex/parse';
import { mathToPlain, parseMath } from '../latex/math';

export function richtextToPlain(src: string): string {
  const out: string[] = [];
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    let line = raw.trim().replace(/^(#{1,2}|>|-|•)\s+/, '');
    line = line.replace(/\$\$?([^$]+)\$\$?/g, (_m, g: string) => ` ${mathToPlain(parseMath(g).nodes)} `).replace(/\*\*?/g, '').replace(/\\\$/g, '$');
    if (line.trim()) out.push(line.replace(/\s+/g, ' ').trim());
  }
  return out.join('\n');
}

export type LessonFormat = 'latex' | 'richtext';

// Format explicite si présent ; sinon détection prudente (le mini-langage historique n'utilise jamais \begin ni \section)
export function detectFormat(format: string | null | undefined, body: string): LessonFormat {
  if (format === 'latex' || format === 'richtext') return format;
  return /\\(begin|section|subsection|textbf|item)\b/.test(body) ? 'latex' : 'richtext';
}

export function lessonToPlain(format: LessonFormat, body: string): string {
  return format === 'latex' ? latexToPlain(body) : richtextToPlain(body);
}
