// Règles du profil (pures)

export const EDUCATION_LEVELS = [
  'bepc',
  'bac',
  'bac2',
  'licence',
  'master',
  'doctorat',
  'other',
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export function isEducationLevel(value: string | null): value is EducationLevel {
  return value !== null && (EDUCATION_LEVELS as readonly string[]).includes(value);
}

export const MAX_DIPLOMAS = 10;
export const MAX_DIPLOMA_LENGTH = 60;

// Nettoie la liste : espaces, doublons (sans tenir compte de la casse), longueur, nombre maximum
export function cleanDiplomas(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const text = item.replace(/\s+/g, ' ').trim().slice(0, MAX_DIPLOMA_LENGTH);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= MAX_DIPLOMAS) break;
  }
  return out;
}

export function parseDiplomas(json: string | null): string[] {
  if (!json) return [];
  try {
    const value = JSON.parse(json) as unknown;
    return Array.isArray(value) ? cleanDiplomas(value.filter((v): v is string => typeof v === 'string')) : [];
  } catch {
    return [];
  }
}
