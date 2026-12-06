export const colors = {
  bg: '#0B1220',
  surface: '#0F1A30',
  card: '#131E36',
  cardAlt: '#1A2745',
  border: '#24345A',
  primary: '#2DD4BF',
  primaryDark: '#0F766E',
  onPrimary: '#06201C',
  brand: '#F7841A',
  accent: '#FBBF24',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#60A5FA',
  text: '#F8FAFC',
  muted: '#94A3B8',
  faint: '#64748B',
  overlay: 'rgba(5, 10, 20, 0.6)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const font = {
  caption: 12,
  small: 13,
  body: 15,
  subtitle: 17,
  title: 22,
  headline: 28,
} as const;

export const MIN_TOUCH = 48;
