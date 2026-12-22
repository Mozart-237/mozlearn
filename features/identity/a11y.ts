// Accessibilité : préférences, palettes adaptées, calcul de contraste. Logique pure (aucun import).
import type { Palette, ThemeMode } from '../../theme/tokens';

export const TEXT_SCALES = [1, 1.15, 1.3, 1.5] as const;
export const COLOR_BLIND = ['none', 'protanopia', 'deuteranopia', 'tritanopia'] as const;
export type ColorBlindMode = (typeof COLOR_BLIND)[number];

export type A11yPrefs = {
  textScale: number;
  highContrast: boolean;
  colorBlind: ColorBlindMode;
  dyslexia: boolean;
  captions: boolean; // sous-titres affichés par défaut
  transcripts: boolean; // transcription des audios affichée par défaut
  signLanguage: boolean; // vidéo en langue des signes quand elle existe
};

export const A11Y_DEFAULT: A11yPrefs = {
  textScale: 1,
  highContrast: false,
  colorBlind: 'none',
  dyslexia: false,
  captions: true,
  transcripts: true,
  signLanguage: false,
};

export function parseA11y(json: string | null): A11yPrefs {
  if (!json) return A11Y_DEFAULT;
  try {
    const r = JSON.parse(json) as Record<string, unknown>;
    const bool = (k: keyof A11yPrefs) => (typeof r[k] === 'boolean' ? (r[k] as boolean) : (A11Y_DEFAULT[k] as boolean));
    return {
      textScale: (TEXT_SCALES as readonly number[]).includes(r.textScale as number) ? (r.textScale as number) : 1,
      highContrast: bool('highContrast'),
      colorBlind: (COLOR_BLIND as readonly unknown[]).includes(r.colorBlind) ? (r.colorBlind as ColorBlindMode) : 'none',
      dyslexia: bool('dyslexia'),
      captions: bool('captions'),
      transcripts: bool('transcripts'),
      signLanguage: bool('signLanguage'),
    };
  } catch {
    return A11Y_DEFAULT;
  }
}

export const isDefaultA11y = (a: A11yPrefs): boolean => JSON.stringify(a) === JSON.stringify(A11Y_DEFAULT);

// ---------- Couleurs ----------
function parseHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, ratio: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  if (!x || !y) return a;
  const c = x.map((v, i) => Math.round(v * (1 - ratio) + y[i] * ratio));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function luminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function highContrast(p: Palette, mode: ThemeMode): Palette {
  return mode === 'dark'
    ? { ...p, text: '#FFFFFF', muted: '#E6EDF7', faint: '#C9D6EA', border: '#9DB6DB', primary: '#8CC8FF', danger: '#FF8A7E', success: '#5DF0A0', warning: '#FFD25E', onPrimary: '#000000' }
    : { ...p, text: '#000000', muted: '#1B2A41', faint: '#33445F', border: '#1B2A41', primary: '#003A7A', primaryDark: '#001F44', danger: '#B3150B', success: '#0B5E2C', warning: '#7A3A00' };
}

// Paires sûres pour les daltoniens (palette d'Okabe et Ito) : bleu / vermillon à la place du vert / rouge.
function colorBlindPalette(p: Palette, mode: ThemeMode, kind: ColorBlindMode): Palette {
  if (kind === 'none') return p;
  const dark = mode === 'dark';
  const bg = p.card;
  const blue = dark ? '#56B4E9' : '#0072B2';
  const verm = dark ? '#FF8F4D' : '#C24E00';
  const yellow = dark ? '#F0E442' : '#8A6A00';
  if (kind === 'tritanopia') {
    // bleu/jaune confondus : on garde vert/rouge mais on sépare le jaune de l'orange de la marque
    const teal = dark ? '#34D399' : '#0B6B45';
    const red = dark ? '#FF6B8A' : '#B8163E';
    return { ...p, success: teal, successSoft: mix(bg, teal, 0.14), danger: red, dangerSoft: mix(bg, red, 0.14), warning: dark ? '#FFB86B' : '#8A4B00', warningSoft: mix(bg, dark ? '#FFB86B' : '#8A4B00', 0.14) };
  }
  return {
    ...p,
    success: blue,
    successSoft: mix(bg, blue, 0.14),
    danger: verm,
    dangerSoft: mix(bg, verm, 0.14),
    warning: yellow,
    warningSoft: mix(bg, yellow, 0.14),
  };
}

function dyslexiaPalette(p: Palette, mode: ThemeMode): Palette {
  // Fond crème moins éblouissant en mode clair ; le mode sombre est conservé
  return mode === 'dark' ? p : { ...p, bg: '#FBF6E8', cardAlt: '#F3ECD8' };
}

export function applyA11yToPalette(p: Palette, a: A11yPrefs, mode: ThemeMode): Palette {
  if (isDefaultA11y(a)) return p;
  let out = colorBlindPalette(p, mode, a.colorBlind);
  if (a.dyslexia) out = dyslexiaPalette(out, mode);
  if (a.highContrast) out = highContrast(out, mode);
  return { ...out };
}

// Espacement de lecture pour les textes longs (mode dyslexie)
export function readingStyle(a: A11yPrefs): { letterSpacing: number; lineHeightMul: number; wordSpacingHint: boolean } {
  return a.dyslexia ? { letterSpacing: 0.6, lineHeightMul: 1.6, wordSpacingHint: true } : { letterSpacing: 0, lineHeightMul: 1.35, wordSpacingHint: false };
}
