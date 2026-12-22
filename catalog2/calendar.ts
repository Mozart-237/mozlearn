// Lot b1 : calendrier intelligent (fonctions pures) : ouvertures, clôtures, épreuves, compte à rebours,
// mention « confirmée » / « estimation », filtre par pays de résidence (voir filters.residenceMatch).
import { addDays, daysBetween, isDay, REMINDER_OFFSETS } from '../catalog/deadlines';
import type { EventKind, Reliability } from './model';

export type CalEvent = {
  id: string;
  examId: string;
  kind: EventKind;
  start: string; // AAAA-MM-JJ ou AAAA-MM
  end: string | null;
  precision: 'day' | 'month';
  reliability: Reliability;
  estimate: boolean;
  approx: boolean;
  label: string | null;
};

export type CalEntry = CalEvent & {
  /** jours restants jusqu'au début (jour connu seulement) */
  daysLeft: number | null;
  /** mois de regroupement AAAA-MM */
  month: string;
  /** vrai si la date est encore à venir ou en cours */
  upcoming: boolean;
  /** « confirmed » = date relevée ; « estimate » = projection à confirmer sur l'avis officiel */
  mention: Reliability;
};

export function monthOf(value: string): string {
  return value.slice(0, 7);
}
function lastDayOfMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
/** fin effective d'un événement (jour) */
export function endOf(e: Pick<CalEvent, 'start' | 'end' | 'precision'>): string {
  const last = e.end ?? e.start;
  return last.length === 10 ? last : lastDayOfMonth(last);
}
function startDay(e: Pick<CalEvent, 'start'>): string {
  return e.start.length === 10 ? e.start : `${e.start}-01`;
}

export function toEntry(e: CalEvent, today: string): CalEntry {
  const sd = startDay(e);
  const ed = endOf(e);
  return {
    ...e,
    daysLeft: e.precision === 'day' && isDay(e.start) ? daysBetween(today, e.start) : null,
    month: monthOf(sd),
    upcoming: ed >= today,
    mention: e.estimate ? 'estimate' : e.reliability,
  };
}

export type CalendarOptions = { today: string; horizonDays?: number; includePast?: boolean; kinds?: EventKind[] };

/** Événements à venir (ou en cours), triés ; les estimations ne sont gardées que si aucune date confirmée n'existe
 * déjà pour le même concours et le même type d'événement dans la même année. */
export function buildCalendar(events: CalEvent[], opts: CalendarOptions): CalEntry[] {
  const horizon = opts.horizonDays ?? 400;
  const limit = addDays(opts.today, horizon);
  const entries = events.filter((e) => !opts.kinds || opts.kinds.includes(e.kind)).map((e) => toEntry(e, opts.today));
  const confirmedKey = new Set(entries.filter((e) => !e.estimate && e.upcoming).map((e) => `${e.examId}|${e.kind}|${e.month.slice(0, 4)}`));
  return entries
    .filter((e) => (opts.includePast ? true : e.upcoming))
    .filter((e) => startDay(e) <= limit)
    .filter((e) => !(e.estimate && confirmedKey.has(`${e.examId}|${e.kind}|${e.month.slice(0, 4)}`)))
    .sort((a, b) => (startDay(a) < startDay(b) ? -1 : startDay(a) > startDay(b) ? 1 : a.examId.localeCompare(b.examId)));
}

export function groupByMonth(entries: CalEntry[]): { month: string; entries: CalEntry[] }[] {
  const map = new Map<string, CalEntry[]>();
  for (const e of entries) {
    const list = map.get(e.month) ?? [];
    list.push(e);
    map.set(e.month, list);
  }
  return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([month, list]) => ({ month, entries: list }));
}

const COUNTDOWN_KINDS: EventKind[] = ['reg_open', 'reg_close', 'exam', 'oral', 'other'];

/** Prochaine date au jour (compte à rebours) d'un concours, avec sa mention de fiabilité. */
export function nextKeyDate(events: CalEvent[], today: string): CalEntry | null {
  const days = events
    .filter((e) => !e.estimate && e.precision === 'day' && COUNTDOWN_KINDS.includes(e.kind))
    .map((e) => toEntry(e, today))
    .filter((e) => (e.daysLeft ?? -1) >= 0 || (e.end && endOf(e) >= today));
  if (days.length === 0) return null;
  return days.sort((a, b) => (a.start < b.start ? -1 : 1))[0];
}

/** Prochain mois estimé (projection) d'un concours. */
export function nextEstimateMonth(events: CalEvent[], today: string): string | null {
  const m = events
    .filter((e) => e.estimate)
    .map((e) => toEntry(e, today))
    .filter((e) => e.upcoming)
    .sort((a, b) => (a.month < b.month ? -1 : 1));
  return m[0]?.month ?? null;
}

export type DueReminder = { key: string; examId: string; kind: EventKind; date: string; offset: number; estimate: boolean };

/** Rappels à émettre aujourd'hui (dans l'application, pas de notification système).
 * Dates exactes : J-30, 14, 7, 3, 1 et jour J (jamais pour un événement déjà passé).
 * Estimations : un seul rappel (clé unique), émis pendant le mois qui précède le mois estimé. */
export function dueReminders(events: CalEvent[], today: string): DueReminder[] {
  const out: DueReminder[] = [];
  for (const e of events) {
    if (e.kind === 'results' || e.kind === 'other') continue;
    if (!e.estimate && e.precision === 'day' && isDay(e.start)) {
      const left = daysBetween(today, e.start);
      const hit = REMINDER_OFFSETS.find((o) => o === left);
      if (hit !== undefined) out.push({ key: `${e.id}:${e.start}:${hit}`, examId: e.examId, kind: e.kind, date: e.start, offset: hit, estimate: false });
    } else if (e.estimate) {
      const [y, m] = e.start.slice(0, 7).split('-').map(Number);
      const prev = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
      if (today.slice(0, 7) === prev.slice(0, 7)) {
        out.push({ key: `${e.id}:${e.start}:est`, examId: e.examId, kind: e.kind, date: e.start, offset: -1, estimate: true });
      }
    }
  }
  return out;
}

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** Libellé de mois selon la langue : utilise Intl si disponible, sinon le français. */
export function monthLabel(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number);
  try {
    const text = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
    if (text && !/Invalid/i.test(text)) return text;
  } catch {
    // Intl indisponible
  }
  return `${MONTHS_FR[m - 1]} ${y}`;
}
