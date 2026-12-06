import type { Lang } from '../i18n';

export type I18n = { fr: string; en?: string; ar?: string; pt?: string };

export function pick(text: I18n, lang: Lang): string {
  return text[lang] ?? text.fr;
}

export type ExamCategory =
  | 'fonction_publique'
  | 'ecole_nationale'
  | 'sante'
  | 'ingenieur'
  | 'securite_defense'
  | 'enseignement'
  | 'justice'
  | 'finance'
  | 'bourse'
  | 'autre';

export type PaperFormat = 'qcm' | 'written' | 'oral' | 'practical' | 'mixed';
