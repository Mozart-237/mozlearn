import type { Messages } from '../../i18n';
import type { Phase } from './deadlines';

type C = Messages['catalog'];

// « Inscriptions ouvertes · jusqu’au 2027-02-28 »
export function phaseLine(c: C, phase: Phase, date: string | null): string {
  const label = c.phases[phase];
  if (!date) return label;
  const prefix =
    phase === 'upcoming' ? c.from : phase === 'open' || phase === 'closing_soon' ? c.until : c.examOn;
  return `${label} · ${prefix} ${date}`;
}

export function daysLabel(c: C, daysLeft: number): string {
  return daysLeft === 0 ? c.today : `${daysLeft} ${c.daysShort}`;
}
