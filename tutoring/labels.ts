import type { Messages } from '../../i18n';
import { flagLabel, fill } from '../community/labels';
import type { ContentFlag } from '../community/safety';
import type { TDenied } from './repository';

export function tDeniedText(t: Messages, d: TDenied): string {
  const c = t.wp_g2;
  switch (d.reason) {
    case 'no_pseudonym': case 'no_rules': return c.errNeedProfile;
    case 'minor_guardian': return c.errGuardian;
    case 'minor_mentor': return c.errMinorMentor;
    case 'rate_limited': return fill(t.wp_g1.fRate, { s: Math.ceil((d.waitMs ?? 0) / 1000) });
    case 'content': return fill(t.wp_g1.fBlocked, { r: (d.flags ?? []).map((f) => flagLabel(t.wp_g1, f as ContentFlag)).join(', ') });
    case 'past': return c.errPast;
    case 'overlap': return c.errOverlap;
    case 'no_booking': return c.errNoBooking;
    case 'not_completed': return c.errNotCompleted;
    case 'duplicate': return c.errDuplicate;
    case 'no_tutor': return c.tNotFound;
    default: return c.errInvalid;
  }
}
