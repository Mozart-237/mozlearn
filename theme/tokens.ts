// Palette tirée du logo MozLearn : bleu marine, orange, vert. Blanc dominant en mode clair.
export type Palette = {
  bg: string;
  surface: string;
  card: string;
  cardAlt: string;
  border: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  onPrimary: string;
  brand: string; // orange du logo
  brandSoft: string;
  accent: string;
  success: string; // vert du logo
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  text: string;
  muted: string;
  faint: string;
  hero: string; // fond des grandes cartes mises en avant
  onHero: string;
  heroSoft: string;
  overlay: string;
  shadow: string;
};

export const lightColors: Palette = {
  bg: '#F7FAFE',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  cardAlt: '#EEF4FB',
  border: '#DCE6F2',
  primary: '#0A4D95',
  primaryDark: '#003060',
  primarySoft: '#E6F0FB',
  onPrimary: '#FFFFFF',
  brand: '#F7841A',
  brandSoft: '#FFF0E0',
  accent: '#F7841A',
  success: '#12803F',
  successSoft: '#E2F4EA',
  warning: '#B45309',
  warningSoft: '#FFF3DC',
  danger: '#D92D20',
  dangerSoft: '#FDE8E6',
  info: '#2563EB',
  text: '#0B1F3A',
  muted: '#566884',
  faint: '#8796AC',
  hero: '#0A4D95',
  onHero: '#FFFFFF',
  heroSoft: 'rgba(255,255,255,0.16)',
  overlay: 'rgba(11, 31, 58, 0.45)',
  shadow: '#0B2A55',
};

export const darkColors: Palette = {
  bg: '#08111F',
  surface: '#0D1829',
  card: '#111F36',
  cardAlt: '#182A47',
  border: '#243A5E',
  primary: '#5AAEFF',
  primaryDark: '#2F7FD1',
  primarySoft: '#12294A',
  onPrimary: '#04182E',
  brand: '#FF9A3D',
  brandSoft: '#3A2410',
  accent: '#FF9A3D',
  success: '#3DDC84',
  successSoft: '#0F2E21',
  warning: '#FBBF24',
  warningSoft: '#3A2D0C',
  danger: '#FF6B5E',
  dangerSoft: '#3A1815',
  info: '#7DB8FF',
  text: '#F2F6FC',
  muted: '#9DB0CC',
  faint: '#6F83A3',
  hero: '#0F3D78',
  onHero: '#FFFFFF',
  heroSoft: 'rgba(255,255,255,0.12)',
  overlay: 'rgba(2, 6, 14, 0.65)',
  shadow: '#000000',
};

export type ThemeMode = 'light' | 'dark';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

const BASE_FONT = {
  caption: 12,
  small: 13,
  body: 15,
  subtitle: 17,
  title: 22,
  headline: 28,
} as const;

// Échelle de texte choisie dans Accessibilité (1 = normal). Modifiée par ThemeProvider (lot a1).
export const textScale = { value: 1 };
export function setTextScale(value: number): void {
  textScale.value = Number.isFinite(value) ? Math.min(2, Math.max(0.8, value)) : 1;
}
const scaled = (n: number) => Math.round(n * textScale.value);

export const font = {
  get caption(): number { return scaled(BASE_FONT.caption); },
  get small(): number { return scaled(BASE_FONT.small); },
  get body(): number { return scaled(BASE_FONT.body); },
  get subtitle(): number { return scaled(BASE_FONT.subtitle); },
  get title(): number { return scaled(BASE_FONT.title); },
  get headline(): number { return scaled(BASE_FONT.headline); },
};

export const MIN_TOUCH = 48;

// Ombre douce en mode clair ; en mode sombre, on s'appuie sur les bordures
export function elevation(c: Palette, mode: ThemeMode, level: 1 | 2 | 3 = 1) {
  if (mode === 'dark') return { elevation: 0 };
  const o = { 1: 0.08, 2: 0.12, 3: 0.18 }[level];
  const r = { 1: 8, 2: 14, 3: 22 }[level];
  return {
    shadowColor: c.shadow,
    shadowOpacity: o,
    shadowRadius: r,
    shadowOffset: { width: 0, height: level * 3 },
    elevation: level * 2,
  };
}
