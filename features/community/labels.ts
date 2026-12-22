// Libellés des refus de contenu (pur) : transforme des drapeaux en texte localisé.
import type { Messages } from '../../i18n';
import type { ContentFlag } from './safety';
import type { Denied } from './repository';

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function flagLabel(c: Messages['wp_g1'], f: ContentFlag): string {
  const m: Record<ContentFlag, string> = { insult: c.flagInsult, phone: c.flagPhone, email: c.flagEmail, link: c.flagLink, handle: c.flagHandle, scam: c.flagScam, meet: c.flagMeet, shouting: c.flagShouting, repeat: c.flagRepeat, empty: c.flagEmpty, long: c.flagLong };
  return m[f];
}
export function deniedText(c: Messages['wp_g1'], d: Denied): string {
  switch (d.reason) {
    case 'no_pseudonym': case 'no_rules': return c.fNeedRules;
    case 'rate_limited': return fill(c.fRate, { s: Math.ceil((d.waitMs ?? 0) / 1000) });
    case 'content': return fill(c.fBlocked, { r: (d.flags ?? []).map((f) => flagLabel(c, f)).join(', ') });
    case 'minor_dm': return c.mBlockedMinor;
    case 'minor_guardian': return c.mBlockedGuardian;
    default: return c.fInvalid;
  }
}
export function pseudoError(c: Messages['wp_g1'], reason: string): string {
  return reason === 'length' ? c.pErrLength : reason === 'chars' ? c.pErrChars : reason === 'personal' ? c.pErrPersonal : c.pErrReal;
}
