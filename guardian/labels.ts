import type { Messages } from '../../i18n';
import { fill } from '../community/labels';
import type { GDenied } from './repository';

type Reason = GDenied['reason'] | 'invalid_url' | 'invalid_events' | 'empty' | 'past' | 'duplicate';
/** Message d'erreur lisible pour tous les refus du lot g3. */
export function deniedText(t: Messages, reason: string): string {
  const c = t.wp_g3;
  switch (reason as Reason) {
    case 'invalid_code': return c.errInvalidCode;
    case 'expired': return c.errExpired;
    case 'not_found': return c.errNotFound;
    case 'not_active': return c.errNotActive;
    case 'minor_needs_guardian': return c.errMinorRevoke;
    case 'guardian_locked': return c.errLocked;
    case 'adult_child': return c.errAdult;
    case 'not_shared': return c.errNotShared;
    case 'invalid_url': return c.errUrl;
    case 'invalid_events': return c.errEvents;
    case 'empty': return c.errEmpty;
    case 'past': return c.errPast;
    case 'duplicate': return c.errDuplicate;
    default: return c.errInvalid;
  }
}
export function scopeLabel(t: Messages, scope: string): string {
  const c = t.wp_g3;
  return scope === 'progress' ? c.sProgress : scope === 'time' ? c.sTime : scope === 'weekly_report' ? c.sWeekly : c.sAlerts;
}
export function auditText(t: Messages, domain: string, action: string): string {
  const c = t.wp_g3;
  if (action === 'invite_created') return c.aInvite;
  if (action === 'link_active') return c.aLinkActive;
  if (action.startsWith('link_revoked')) return c.aRevoked;
  if (action.startsWith('share_on:')) return fill(c.aShareOn, { x: scopeLabel(t, action.split(':')[1]) });
  if (action.startsWith('share_off:')) return fill(c.aShareOff, { x: scopeLabel(t, action.split(':')[1]) });
  if (action === 'report_built') return c.aReport;
  if (action.startsWith('rules_set')) return c.aRules;
  return fill(domain === 'school' ? c.aSchool : c.aEco, { x: action.replace(/_/g, ' ') });
}
export const dateText = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
