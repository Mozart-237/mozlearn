// Formatage local : nombres, devises, dates, tailles. Intl si disponible (Hermes peut ne pas l'avoir), sinon repli sûr.
import type { Lang } from '../../i18n/lang';

const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB', ar: 'ar', pt: 'pt-PT' };

function intl(): typeof Intl | null {
  try {
    return typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function' ? Intl : null;
  } catch {
    return null;
  }
}

function groupDigits(int: string, sep: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** Repli sans Intl. */
function plainNumber(n: number, lang: Lang, maxFrac: number, trim = true): string {
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(maxFrac);
  let [i, f = ''] = fixed.split('.');
  if (trim) f = f.replace(/0+$/, '');
  const sep = lang === 'en' ? ',' : lang === 'pt' ? ' ' : ' ';
  const dec = lang === 'en' ? '.' : ',';
  return `${neg ? '-' : ''}${groupDigits(i, sep)}${f ? dec + f : ''}`;
}

export function formatNumber(n: number, lang: Lang, maxFrac = 1): string {
  if (!Number.isFinite(n)) return '—';
  const I = intl();
  if (I) {
    try {
      return new I.NumberFormat(LOCALE[lang], { maximumFractionDigits: maxFrac }).format(n);
    } catch {
      /* repli */
    }
  }
  return plainNumber(n, lang, maxFrac);
}

/** Devises d'Afrique les plus courantes, sans montant inventé : sert seulement à écrire un montant donné. */
const CURRENCY_FALLBACK: Record<string, { symbol: string; decimals: number; after: boolean }> = {
  XOF: { symbol: 'F CFA', decimals: 0, after: true },
  XAF: { symbol: 'F CFA', decimals: 0, after: true },
  MZN: { symbol: 'MT', decimals: 2, after: true },
  MAD: { symbol: 'MAD', decimals: 2, after: true },
  DZD: { symbol: 'DA', decimals: 2, after: true },
  TND: { symbol: 'DT', decimals: 3, after: true },
  EUR: { symbol: '€', decimals: 2, after: true },
  USD: { symbol: '$', decimals: 2, after: false },
};

export function formatCurrency(amount: number, currency: string, lang: Lang): string {
  if (!Number.isFinite(amount)) return '—';
  const code = currency.toUpperCase();
  const I = intl();
  if (I) {
    try {
      return new I.NumberFormat(LOCALE[lang], { style: 'currency', currency: code }).format(amount);
    } catch {
      /* repli */
    }
  }
  const c = CURRENCY_FALLBACK[code] ?? { symbol: code, decimals: 2, after: true };
  const s = plainNumber(amount, lang, c.decimals, false);
  return c.after ? `${s} ${c.symbol}` : `${c.symbol}${s}`;
}

const MONTHS: Record<Lang, string[]> = {
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
};

/** Date longue (jour mois année) en UTC pour rester stable d'un fuseau à l'autre ; entrée : timestamp ou 'AAAA-MM-JJ'. */
export function formatDate(input: number | string, lang: Lang): string {
  const d = typeof input === 'number' ? new Date(input) : new Date(`${input.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '—';
  const I = intl();
  if (I && typeof I.DateTimeFormat === 'function') {
    try {
      return new I.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
    } catch {
      /* repli */
    }
  }
  const day = String(d.getUTCDate());
  const month = MONTHS[lang][d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return lang === 'en' ? `${day} ${month} ${year}` : lang === 'pt' ? `${day} de ${month} de ${year}` : `${day} ${month} ${year}`;
}

const UNITS: Record<Lang, string[]> = {
  fr: ['o', 'Ko', 'Mo', 'Go'],
  en: ['B', 'KB', 'MB', 'GB'],
  pt: ['B', 'KB', 'MB', 'GB'],
  ar: ['بايت', 'ك.ب', 'م.ب', 'ج.ب'],
};

/** Taille lisible (base 1024). */
export function formatBytes(bytes: number, lang: Lang): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < 3) {
    v /= 1024;
    u += 1;
  }
  return `${formatNumber(v, lang, u === 0 ? 0 : v < 10 ? 1 : 0)} ${UNITS[lang][u]}`;
}

/** Durée restante lisible à partir de secondes. */
export function formatEta(seconds: number, lang: Lang): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const u = { fr: ['s', 'min', 'h'], en: ['s', 'min', 'h'], pt: ['s', 'min', 'h'], ar: ['ث', 'د', 'س'] }[lang];
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} ${u[0]}`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} ${u[1]}`;
  return `${formatNumber(seconds / 3600, lang, 1)} ${u[2]}`;
}
