// Fonctions pures : consentements enregistrés sur l'appareil (puis synchronisés plus tard)

// Version des textes juridiques acceptés. À changer à chaque modification des CGU / de la politique :
// l'écran de bienvenue redemandera alors l'acceptation.
export const LEGAL_VERSION = '2026-12-draft';

export type ConsentKind = 'terms' | 'privacy' | 'data' | 'notifications' | 'ai';

export const CONSENT_KINDS: ConsentKind[] = ['terms', 'privacy', 'data', 'notifications', 'ai'];
export const REQUIRED_CONSENTS: ConsentKind[] = ['terms', 'privacy'];

export type ConsentEntry = { granted: boolean; version: string; at: number };
export type ConsentMap = Partial<Record<ConsentKind, ConsentEntry>>;

export function parseConsents(json: string | null): ConsentMap {
  if (!json) return {};
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const map: ConsentMap = {};
    for (const kind of CONSENT_KINDS) {
      const e = raw[kind] as Partial<ConsentEntry> | undefined;
      if (e && typeof e.granted === 'boolean' && typeof e.version === 'string' && typeof e.at === 'number') {
        map[kind] = { granted: e.granted, version: e.version, at: e.at };
      }
    }
    return map;
  } catch {
    return {};
  }
}

// Les consentements obligatoires (CGU, confidentialité) ne se retirent pas ici :
// les retirer revient à supprimer le compte.
export function applyConsent(
  map: ConsentMap,
  kind: ConsentKind,
  granted: boolean,
  now: number,
  version: string = LEGAL_VERSION,
): ConsentMap {
  if (!granted && REQUIRED_CONSENTS.includes(kind)) return map;
  return { ...map, [kind]: { granted, version, at: now } };
}

export function hasAcceptedLegal(map: ConsentMap, version: string = LEGAL_VERSION): boolean {
  return REQUIRED_CONSENTS.every((k) => map[k]?.granted === true && map[k]?.version === version);
}

// Les consentements facultatifs sont refusés tant que la personne n'a pas dit oui
export function isGranted(map: ConsentMap, kind: ConsentKind): boolean {
  return map[kind]?.granted === true;
}
