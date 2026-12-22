// Lot b2 : logique pure « après le concours » (suivi, dossiers, retours, réseau).
export const ARRIVAL_ITEMS = ['integration_contact', 'housing', 'local_transport', 'bank_money', 'health_cover', 'school_rules', 'student_card', 'meet_peers', 'budget_plan'] as const;
export const DOSSIER_ITEMS = ['admission_letter', 'enroll_form', 'id_copies', 'photos', 'diploma_copy', 'medical_cert', 'fees_payment', 'insurance', 'official_confirm'] as const;
export const SCHOL_ITEMS = ['id_copies', 'transcripts', 'diploma_copy', 'cv', 'motivation', 'recommendations', 'language_proof', 'photos', 'income_proof', 'submit_early'] as const;
export const SUPPLY_ITEMS = ['convocation', 'id_card', 'pens', 'pencils', 'ruler', 'calculator_if_allowed', 'water', 'watch', 'snack', 'clear_bag', 'rules_read', 'route_checked'] as const;
export const TRAVEL_ITEMS = ['route_known', 'transport_booked', 'money_for_trip', 'phone_charged', 'leave_early', 'backup_transport', 'center_contact'] as const;

export function templateKeys(listId: string): readonly string[] {
  if (listId.startsWith('schol:')) return SCHOL_ITEMS;
  switch (listId) {
    case 'arrival': return ARRIVAL_ITEMS;
    case 'dossier': return DOSSIER_ITEMS;
    case 'supplies': return SUPPLY_ITEMS;
    case 'travel': return TRAVEL_ITEMS;
    default: return [];
  }
}

export function progress(tasks: { done: number | null }[]): { done: number; total: number; pct: number } {
  const done = tasks.filter((t) => t.done === 1).length;
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

const DAY = 86400000;
export function isoDate(s: string | null | undefined): boolean {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
export function daysUntil(date: string | null | undefined, today: string): number | null {
  if (!isoDate(date) || !isoDate(today)) return null;
  const a = date!.split('-').map(Number), b = today.split('-').map(Number);
  return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / DAY);
}

export const RESULT_STATUSES = ['waiting', 'admitted', 'waitlist', 'rejected', 'appealing'] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export type ResultLite = { status: string; appeal_deadline?: string | null };
export function resultsSummary(list: ResultLite[]): Record<ResultStatus, number> {
  const out = Object.fromEntries(RESULT_STATUSES.map((s) => [s, 0])) as Record<ResultStatus, number>;
  for (const r of list) if (r.status in out) out[r.status as ResultStatus] += 1;
  return out;
}
/** Recours : ouvert tant que la date limite saisie n'est pas dépassée (la date vient de l'avis officiel). */
export function appealState(r: ResultLite, today: string): { kind: 'none' | 'unknown' | 'open' | 'today' | 'closed'; days: number | null } {
  if (r.status !== 'rejected' && r.status !== 'waitlist' && r.status !== 'appealing') return { kind: 'none', days: null };
  const d = daysUntil(r.appeal_deadline, today);
  if (d === null) return { kind: 'unknown', days: null };
  return { kind: d < 0 ? 'closed' : d === 0 ? 'today' : 'open', days: d };
}

export type MoneyLite = { amount: number; currency: string; paid: number };
export function totalsByCurrency(items: MoneyLite[]): { currency: string; total: number; paid: number; remaining: number }[] {
  const m = new Map<string, { total: number; paid: number }>();
  for (const i of items) {
    const c = (i.currency || '').trim().toUpperCase();
    const e = m.get(c) ?? { total: 0, paid: 0 };
    e.total += i.amount; if (i.paid === 1) e.paid += i.amount;
    m.set(c, e);
  }
  return [...m.entries()].map(([currency, e]) => ({ currency, total: round2(e.total), paid: round2(e.paid), remaining: round2(e.total - e.paid) }));
}
export function round2(n: number): number { return Math.round(n * 100) / 100; }
export function parseAmount(s: string): number | null {
  const n = Number(s.trim().replace(/\s/g, '').replace(',', '.'));
  return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
}

/** Retours d'expérience : fréquence des sujets cités par l'utilisateur (séparés par virgule ou point-virgule). */
export function splitTopics(s: string | null | undefined): string[] {
  return (s ?? '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
}
export function topicFrequency(entries: { topics?: string | null }[]): { topic: string; count: number }[] {
  const m = new Map<string, { topic: string; count: number }>();
  for (const e of entries) {
    for (const t of new Set(splitTopics(e.topics).map((x) => x.toLowerCase()))) {
      const key = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
      const cur = m.get(key) ?? { topic: t, count: 0 };
      cur.count += 1; m.set(key, cur);
    }
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
}
export function validateFeedback(f: { exam_label: string; year?: number | null; topics?: string; advice?: string }): string | null {
  if (!f.exam_label.trim()) return 'label';
  if (f.year != null && (!Number.isInteger(f.year) || f.year < 1950 || f.year > 2100)) return 'year';
  if (!splitTopics(f.topics).length && !(f.advice ?? '').trim()) return 'empty';
  return null;
}

export const CONTACT_STATUSES = ['to_contact', 'contacted', 'replied', 'mentor'] as const;
export function contactsDue(list: { next_contact?: string | null; status: string }[], today: string): number {
  return list.filter((c) => c.status !== 'mentor' && (daysUntil(c.next_contact, today) ?? 1) <= 0).length;
}
