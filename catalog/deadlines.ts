// Dates d'inscription et d'examen : fonctions pures (sans dépendance), testables avec `node tests/run.mjs`

export type Phase = 'unknown' | 'upcoming' | 'open' | 'closing_soon' | 'closed' | 'passed';

export type EditionDates = {
  year: number;
  registrationOpen: string | null; // AAAA-MM-JJ
  registrationClose: string | null;
  examDate: string | null;
};

export const CLOSING_SOON_DAYS = 7;
// Jours avant une date limite où un rappel doit être déclenché (utilisé par les notifications)
export const REMINDER_OFFSETS = [30, 14, 7, 3, 1, 0];

export function isDay(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toMs(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / 86400000);
}

export function addDays(day: string, delta: number): string {
  return new Date(toMs(day) + delta * 86400000).toISOString().slice(0, 10);
}

// Où en sont les inscriptions de cette session ?
// Hypothèse : si seule la date de clôture est connue et n'est pas passée, les inscriptions sont considérées en cours.
export function editionPhase(edition: EditionDates, today: string): Phase {
  const open = isDay(edition.registrationOpen) ? edition.registrationOpen : null;
  const close = isDay(edition.registrationClose) ? edition.registrationClose : null;
  const exam = isDay(edition.examDate) ? edition.examDate : null;

  if (!open && !close && !exam) return 'unknown';
  if (exam && exam < today) return 'passed';
  if (close && close < today) return 'closed';
  if (open && open > today) return 'upcoming';
  if (close) return daysBetween(today, close) <= CLOSING_SOON_DAYS ? 'closing_soon' : 'open';
  if (open) return 'open';
  return 'unknown'; // seule la date d'examen est connue et elle n'est pas passée
}

// Session à mettre en avant : la plus proche qui n'est pas terminée, sinon la plus récente
export function pickCurrentEdition<T extends EditionDates>(editions: T[], today: string): T | null {
  if (editions.length === 0) return null;
  const live = editions.filter((e) => editionPhase(e, today) !== 'passed');
  const pool = live.length > 0 ? live : editions;
  return pool.reduce((best, e) =>
    live.length > 0 ? (e.year < best.year ? e : best) : e.year > best.year ? e : best,
  );
}

export type DeadlineKind = 'registration_open' | 'registration_close' | 'exam';

export type Deadline = {
  examId: string;
  kind: DeadlineKind;
  date: string;
  daysLeft: number;
};

// Prochaines dates utiles (aujourd'hui inclus), triées de la plus proche à la plus lointaine
export function upcomingDeadlines(
  exams: { examId: string; editions: EditionDates[] }[],
  today: string,
  horizonDays: number = 90,
): Deadline[] {
  const out: Deadline[] = [];
  for (const exam of exams) {
    const edition = pickCurrentEdition(exam.editions, today);
    if (!edition) continue;
    const candidates: [DeadlineKind, string | null][] = [
      ['registration_open', edition.registrationOpen],
      ['registration_close', edition.registrationClose],
      ['exam', edition.examDate],
    ];
    for (const [kind, date] of candidates) {
      if (!isDay(date)) continue;
      const daysLeft = daysBetween(today, date);
      if (daysLeft >= 0 && daysLeft <= horizonDays) out.push({ examId: exam.examId, kind, date, daysLeft });
    }
  }
  const order: Record<DeadlineKind, number> = { registration_open: 0, registration_close: 1, exam: 2 };
  return out.sort((a, b) => a.daysLeft - b.daysLeft || order[a.kind] - order[b.kind]);
}

// Dates auxquelles rappeler une échéance (les dates passées sont ignorées)
export function reminderDates(deadline: string, today: string): { offset: number; date: string }[] {
  if (!isDay(deadline)) return [];
  return REMINDER_OFFSETS.map((offset) => ({ offset, date: addDays(deadline, -offset) })).filter(
    (r) => r.date >= today,
  );
}

// 5000 -> "5 000" ; 12.5 -> "12,50"
export function formatAmount(amount: number | null | undefined, currency?: string | null): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return null;
  const [int, dec] = amount.toFixed(Number.isInteger(amount) ? 0 : 2).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const text = dec ? `${grouped},${dec}` : grouped;
  return currency ? `${text} ${currency}` : text;
}
