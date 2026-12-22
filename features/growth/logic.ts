// Logique pure de la croissance (lot j2) : liens de parrainage, UTM locales, partenaires (interface), feuille de route.
export const CHANNELS = ['whatsapp', 'facebook', 'tiktok', 'sms', 'other'] as const;
export type Channel = (typeof CHANNELS)[number];
export const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);

export type Utm = { source: string; medium: string; campaign: string };
export function buildUtm(i: { source: string; medium?: string; campaign: string }): Utm | null {
  const source = slug(i.source); const campaign = slug(i.campaign);
  if (!source || !campaign) return null;
  return { source, medium: slug(i.medium ?? '') || 'referral', campaign };
}
export const isHttpsUrl = (u: string | null | undefined): u is string => typeof u === 'string' && /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/.test(u.trim());
/** Lien partageable : seulement si le propriétaire a fourni une adresse de base https. Sinon null (« Non communiqué »). */
export function buildShareUrl(baseUrl: string | null, code: string | null, utm: Utm | null): string | null {
  if (!isHttpsUrl(baseUrl)) return null;
  const q: string[] = [];
  if (code) q.push(`ref=${encodeURIComponent(code)}`);
  if (utm) q.push(`utm_source=${utm.source}`, `utm_medium=${utm.medium}`, `utm_campaign=${utm.campaign}`);
  const base = baseUrl.trim();
  return q.length ? `${base}${base.includes('?') ? '&' : '?'}${q.join('&')}` : base;
}
export function shareMessage(template: string, code: string | null, url: string | null, codeLine: string): string {
  const parts = [template];
  if (url) parts.push(url); else if (code) parts.push(codeLine.replace('{c}', code));
  return parts.join('\n');
}

export type Partner = { id: string; kind: 'institution' | 'telecom' | 'education' | 'ambassador' | 'affiliate'; name: string; country: string | null };
const KINDS = ['institution', 'telecom', 'education', 'ambassador', 'affiliate'];
export function parsePartners(json: unknown): Partner[] {
  const list = (json as { partners?: unknown })?.partners;
  if (!Array.isArray(list)) return [];
  const out: Partner[] = [];
  for (const p of list) {
    const o = p as Record<string, unknown>;
    if (!o || typeof o.id !== 'string' || typeof o.name !== 'string' || !o.name.trim() || !KINDS.includes(String(o.kind))) continue;
    out.push({ id: o.id, kind: o.kind as Partner['kind'], name: o.name.trim().slice(0, 100), country: typeof o.country === 'string' ? o.country : null });
  }
  return out;
}
export const parseBaseUrl = (json: unknown): string | null => { const u = (json as { baseUrl?: unknown })?.baseUrl; return isHttpsUrl(u as string) ? (u as string).trim() : null; };

export type Roadmap = { note: string; phases: { id: string; priority: 'P0' | 'P1' | 'P2'; title: string; items: string[] }[] };
/** Valide le fichier local : priorités P0/P1/P2 seulement, aucune date acceptée. */
export function parseRoadmap(json: unknown): Roadmap {
  const o = (json ?? {}) as { note?: unknown; phases?: unknown };
  const phases = Array.isArray(o.phases) ? o.phases.flatMap((p) => {
    const x = p as Record<string, unknown>;
    if (!x || typeof x.id !== 'string' || typeof x.title !== 'string' || !['P0', 'P1', 'P2'].includes(String(x.priority)) || !Array.isArray(x.items)) return [];
    return [{ id: x.id, priority: x.priority as 'P0' | 'P1' | 'P2', title: x.title, items: x.items.filter((i): i is string => typeof i === 'string') }];
  }) : [];
  return { note: typeof o.note === 'string' ? o.note : '', phases };
}
