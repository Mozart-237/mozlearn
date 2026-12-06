import { fr, type Messages } from './fr';
import { en } from './en';
import { ar } from './ar';
import { pt } from './pt';

export type Lang = 'fr' | 'en' | 'ar' | 'pt';

export const LANGUAGES: { code: Lang; label: string; rtl: boolean }[] = [
  { code: 'fr', label: 'Français', rtl: false },
  { code: 'en', label: 'English', rtl: false },
  { code: 'ar', label: 'العربية', rtl: true },
  { code: 'pt', label: 'Português', rtl: false },
];

const dictionaries: Record<Lang, Messages> = { fr, en, ar, pt };

export function getMessages(lang: Lang): Messages {
  return dictionaries[lang] ?? fr;
}

export function isRTL(lang: Lang): boolean {
  return lang === 'ar';
}
