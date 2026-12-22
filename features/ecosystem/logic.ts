// Logique pure de l'écosystème : validation d'URL de webhook, catalogue d'intégrations (toutes non connectées).
export const WEBHOOK_EVENTS = ['progress.weekly', 'assignment.created', 'class.joined', 'pack.imported'] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
/** HTTPS obligatoire ; adresses locales / privées refusées (SSRF) ; pas d'identifiants dans l'URL. */
export function validateWebhookUrl(raw: string): boolean {
  let u: URL; try { u = new URL(raw.trim()); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) { const [a, b] = h.split('.').map(Number); if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return false; }
  return true;
}
export const validIssuer = (raw: string): boolean => { try { const u = new URL(raw.trim()); return u.protocol === 'https:' && u.hostname.includes('.'); } catch { return false; } };
/** Intégrations nommées dans le plan : aucune n'est connectée ; l'app n'affiche que leur interface. */
export const INTEGRATIONS = [
  { id: 'whatsapp', icon: 'logo-whatsapp' },
  { id: 'google_classroom', icon: 'school-outline' },
  { id: 'lms', icon: 'library-outline' },
] as const;
export type IntegrationId = (typeof INTEGRATIONS)[number]['id'];
export const slug = (s: string): string => s.toLowerCase().replace(/^[a-z]_/, '').replace(/[^a-z0-9_.-]/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 60) || 'x';
