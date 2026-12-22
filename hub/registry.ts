import type { HubEntry, HubPlacement } from './types';
import { entries_a1 } from './entries/a1';
import { entries_b1 } from './entries/b1';
import { entries_b2 } from './entries/b2';
import { entries_c1 } from './entries/c1';
import { entries_c2 } from './entries/c2';
import { entries_c3 } from './entries/c3';
import { entries_d1 } from './entries/d1';
import { entries_d2 } from './entries/d2';
import { entries_e } from './entries/e';
import { entries_f } from './entries/f';
import { entries_g1 } from './entries/g1';
import { entries_g2 } from './entries/g2';
import { entries_g3 } from './entries/g3';
import { entries_h } from './entries/h';
import { entries_i } from './entries/i';
import { entries_j } from './entries/j';
import { entries_j2 } from './entries/j2';
import { entries_l } from './entries/l';

export const HUB_ENTRIES: HubEntry[] = [...entries_a1, ...entries_b1, ...entries_b2, ...entries_c1, ...entries_c2, ...entries_c3, ...entries_d1, ...entries_d2, ...entries_e, ...entries_f, ...entries_g1, ...entries_g2, ...entries_g3, ...entries_h, ...entries_i, ...entries_j, ...entries_j2, ...entries_l, ];

export function hubEntries(placement: HubPlacement, all: HubEntry[] = HUB_ENTRIES): HubEntry[] {
  return all
    .filter((e) => e.placement === placement)
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id));
}
