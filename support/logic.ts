// Logique pure du support (lot j2).
export const FAQ_IDS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'] as const;
export type FaqId = (typeof FAQ_IDS)[number];
export const TICKET_CATEGORIES = ['account', 'payment', 'content', 'bug', 'other'] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Recherche dans la FAQ : tous les mots saisis doivent apparaître dans la question ou la réponse. */
export function searchFaq<T extends { q: string; a: string }>(items: T[], query: string): T[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((i) => { const h = norm(`${i.q} ${i.a}`); return words.every((w) => h.includes(w)); });
}

/** Anonymise un texte de journal : e-mails, numéros, jetons, identifiants de l'utilisateur. */
export function anonymize(text: string, userId?: string | null): string {
  let s = text;
  if (userId) s = s.split(userId).join('[user]');
  return s
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b(?:bearer|token|key|secret)[=: ]+\S+/gi, '[secret]')
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[token]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]');
}

export type TicketInput = { category: string; subject: string; body: string };
export function validateTicket(i: TicketInput): 'ok' | 'category' | 'subject' | 'body' {
  if (!(TICKET_CATEGORIES as readonly string[]).includes(i.category)) return 'category';
  if (i.subject.trim().length < 3 || i.subject.trim().length > 120) return 'subject';
  if (i.body.trim().length < 10 || i.body.trim().length > 2000) return 'body';
  return 'ok';
}

export type Diagnostic = { appVersion: string; platform: string; osVersion: string; online: boolean | null; connection: string | null; dbBytes: number | null; lang: string };
export function formatBytes(n: number | null): string | null {
  if (n == null || !Number.isFinite(n) || n < 0) return null;
  if (n < 1024) return `${n} B`; if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`; return `${(n / 1048576).toFixed(1)} MB`;
}
export function diagnosticText(d: Diagnostic, nc: string): string {
  return [`app: ${d.appVersion}`, `platform: ${d.platform} ${d.osVersion}`, `lang: ${d.lang}`, `network: ${d.online == null ? nc : d.online ? 'online' : 'offline'}${d.connection ? ` (${d.connection})` : ''}`, `local-db: ${formatBytes(d.dbBytes) ?? nc}`].join('\n');
}
export type LogLine = { level: string; area: string; message: string; createdAt: number };
export function bugReportText(diag: string, log: LogLine[], userId: string | null): string {
  const lines = log.map((l) => anonymize(`${new Date(l.createdAt).toISOString()} [${l.level}] ${l.area}: ${l.message}`, userId));
  return `${diag}\n--- journal (anonymisé) ---\n${lines.join('\n') || '(vide)'}`;
}

export type SupportContacts = { email: string | null; phone: string | null; whatsapp: string | null; hotline: string | null; localAgents: string[] };
export const EMPTY_CONTACTS: SupportContacts = { email: null, phone: null, whatsapp: null, hotline: null, localAgents: [] };
/** Configuration propriétaire : tout champ absent reste « Non communiqué » (null). */
export function parseContacts(json: unknown): SupportContacts {
  const o = (json ?? {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : null);
  return { email: s(o.email), phone: s(o.phone), whatsapp: s(o.whatsapp), hotline: s(o.hotline), localAgents: Array.isArray(o.localAgents) ? o.localAgents.map(s).filter((x): x is string => !!x) : [] };
}

export type ServiceState = 'unknown' | 'ok' | 'degraded' | 'outage';
export type ServiceStatus = { simulated: boolean; state: ServiceState; message: string | null; updatedAt: number | null };
export const isServiceState = (s: unknown): s is ServiceState => s === 'unknown' || s === 'ok' || s === 'degraded' || s === 'outage';
