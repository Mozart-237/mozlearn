// Cadre des packs de langues locales : manifeste, validation, superposition des textes. Aucune traduction fournie ici.
export type LanguagePackManifest = {
  code: string; // ex. "ln", "wo", "sw" (code de langue)
  name: string; // nom en français
  nativeName: string;
  rtl: boolean;
  version: number;
  baseLang: 'fr' | 'en' | 'ar' | 'pt'; // langue de repli pour les textes manquants
  sizeKb: number | null;
  coverage: number | null; // part des textes traduits, 0..1, annoncée par la source
  reviewed: boolean; // relu par une personne
};

export type PackStrings = { [key: string]: string | PackStrings };

export function validateManifest(raw: unknown): LanguagePackManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.code !== 'string' || !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(r.code)) return null;
  if (typeof r.name !== 'string' || !r.name || typeof r.nativeName !== 'string' || !r.nativeName) return null;
  if (typeof r.version !== 'number' || !Number.isInteger(r.version) || r.version < 1) return null;
  const base = ['fr', 'en', 'ar', 'pt'].includes(r.baseLang as string) ? (r.baseLang as LanguagePackManifest['baseLang']) : 'fr';
  const cov = typeof r.coverage === 'number' && r.coverage >= 0 && r.coverage <= 1 ? r.coverage : null;
  return {
    code: r.code,
    name: r.name.slice(0, 60),
    nativeName: r.nativeName.slice(0, 60),
    rtl: r.rtl === true,
    version: r.version,
    baseLang: base,
    sizeKb: typeof r.sizeKb === 'number' && r.sizeKb >= 0 ? r.sizeKb : null,
    coverage: cov,
    reviewed: r.reviewed === true,
  };
}

export function parsePackStrings(json: string | null): PackStrings {
  if (!json) return {};
  try {
    const v = JSON.parse(json) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as PackStrings) : {};
  } catch {
    return {};
  }
}

// Superpose les textes du pack sur les textes de base. Seules les clés connues de la base sont prises :
// un pack ne peut ni ajouter de clés inconnues, ni remplacer un texte par autre chose qu'un texte.
export function overlayMessages<T>(base: T, pack: PackStrings): T {
  if (typeof base === 'string') return base;
  if (!base || typeof base !== 'object' || Array.isArray(base)) return base;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(base as Record<string, unknown>)) {
    const p = pack[k];
    if (typeof v === 'string') out[k] = typeof p === 'string' && p.trim() ? p : v;
    else if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = overlayMessages(v, p && typeof p === 'object' ? (p as PackStrings) : {});
    else out[k] = v;
  }
  return out as T;
}

export function countStrings(obj: unknown): number {
  if (typeof obj === 'string') return 1;
  if (!obj || typeof obj !== 'object') return 0;
  return Object.values(obj as object).reduce<number>((n, v) => n + countStrings(v), 0);
}

// Part réellement traduite, mesurée sur l'application (et non annoncée par la source)
export function measureCoverage(base: unknown, pack: PackStrings): number {
  const total = countStrings(base);
  if (!total) return 0;
  const walk = (b: unknown, p: unknown): number => {
    if (typeof b === 'string') return typeof p === 'string' && p.trim() ? 1 : 0;
    if (!b || typeof b !== 'object' || !p || typeof p !== 'object') return 0;
    return Object.entries(b as Record<string, unknown>).reduce((n, [k, v]) => n + walk(v, (p as Record<string, unknown>)[k]), 0);
  };
  return walk(base, pack) / total;
}
