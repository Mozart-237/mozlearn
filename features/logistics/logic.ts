// Lot b2 : logique pure de la logistique d'examen.
export function parseTime(s: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((s ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}
export function fmtTime(mins: number): string {
  const x = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}
export type Departure = { arriveBy: string; leaveBy: string; previousDay: boolean };
/** Heure de départ = heure de l'épreuve (ou de la convocation) - marge - durée du trajet ; marge et durée sont saisies. */
export function planDeparture(examTime: string, travelMin: number, bufferMin: number): Departure | null {
  const t = parseTime(examTime);
  if (t === null || !(travelMin >= 0) || !(bufferMin >= 0)) return null;
  const arrive = t - bufferMin, leave = arrive - travelMin;
  return { arriveBy: fmtTime(arrive), leaveBy: fmtTime(leave), previousDay: leave < 0 };
}
export const LODGING_STATUSES = ['idea', 'contacted', 'booked', 'rejected'] as const;
export const LODGING_KINDS = ['family', 'friend', 'hostel', 'hotel', 'residence', 'other'] as const;
export const TRIP_MODES = ['foot', 'bus', 'taxi', 'car', 'train', 'other'] as const;
export function tripCost(trips: { cost?: number | null; currency?: string | null }[]): { currency: string; total: number }[] {
  const m = new Map<string, number>();
  for (const t of trips) if (t.cost) { const c = (t.currency ?? '').trim().toUpperCase(); m.set(c, (m.get(c) ?? 0) + t.cost); }
  return [...m.entries()].map(([currency, total]) => ({ currency, total: Math.round(total * 100) / 100 }));
}
