import type { I18n } from '../data/types';
import type { Lang } from '../i18n';

export function parseI18n(json: string | null): I18n {
  if (!json) return { fr: '' };
  try {
    const value = JSON.parse(json) as I18n;
    return typeof value.fr === 'string' ? value : { fr: '' };
  } catch {
    return { fr: json };
  }
}

export function localized(json: string | null, lang: Lang): string {
  const text = parseI18n(json);
  return text[lang] ?? text.fr;
}

export function newId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${random}`;
}
