// Logique pure du centre de notifications (lot j). Aucune notification système : voir PushTransport.
export const CATEGORIES = ['study', 'streak', 'exam', 'wellbeing', 'motivation', 'support', 'system'] as const;
export type Category = (typeof CATEGORIES)[number];
/** Catégories actives par défaut ; la motivation est désactivée (pas de sollicitation non demandée). */
export const DEFAULT_ENABLED: Record<Category, boolean> = { study: true, streak: true, exam: true, wellbeing: true, motivation: false, support: true, system: true };
export const DEFAULT_CAP = 5;
export const MAX_CAP = 20;

export type Settings = { quietEnabled: boolean; quietStart: number; quietEnd: number; dailyCap: number };
export const DEFAULT_SETTINGS: Settings = { quietEnabled: true, quietStart: 22, quietEnd: 7, dailyCap: DEFAULT_CAP };

export function categoryOf(kind: string): Category {
  if (kind === 'exam_deadline' || kind === 'exam_estimate' || kind === 'exam_deadlines' || kind === 'exam') return 'exam';
  if ((CATEGORIES as readonly string[]).includes(kind)) return kind as Category;
  return 'system';
}
export const clampCap = (n: number) => Math.max(1, Math.min(MAX_CAP, Math.round(Number.isFinite(n) ? n : DEFAULT_CAP)));
export const clampHour = (n: number) => Math.max(0, Math.min(23, Math.round(Number.isFinite(n) ? n : 0)));

/** Heures calmes, y compris à cheval sur minuit (22 -> 7). start === end = journée entière désactivée = aucune heure calme. */
export function isQuiet(hour: number, s: Pick<Settings, 'quietEnabled' | 'quietStart' | 'quietEnd'>): boolean {
  if (!s.quietEnabled || s.quietStart === s.quietEnd) return false;
  return s.quietStart < s.quietEnd ? hour >= s.quietStart && hour < s.quietEnd : hour >= s.quietStart || hour < s.quietEnd;
}
export const dayKey = (ms: number): string => {
  const d = new Date(ms); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
/** Lundi = bit 0 ... dimanche = bit 6 (days_mask du socle, 127 = tous les jours). */
export const dayInMask = (mask: number, ms: number): boolean => ((mask >> ((new Date(ms).getDay() + 6) % 7)) & 1) === 1;

export type Reminder = { id: string; kind: string; hour: number; minute: number; daysMask: number; enabled: boolean };
export type Candidate = { id: string; kind: 'study' | 'streak'; data: Record<string, unknown> };

/**
 * Rappels dus maintenant : seulement depuis les lignes `reminders` de la personne et ses données réelles.
 * Rappel de série : seulement si une série réelle > 0 existe et n'est pas déjà prolongée aujourd'hui.
 */
export function dueReminders(rems: Reminder[], streak: { current: number; lastDay: string | null } | null, userId: string, now: number): Candidate[] {
  const today = dayKey(now); const d = new Date(now); const minutes = d.getHours() * 60 + d.getMinutes();
  const out: Candidate[] = [];
  for (const r of rems) {
    if (!r.enabled || !dayInMask(r.daysMask, now) || minutes < r.hour * 60 + r.minute) continue;
    if (r.kind === 'study') out.push({ id: `jn_study_${userId}_${today}`, kind: 'study', data: { hour: r.hour, minute: r.minute } });
    if (r.kind === 'streak' && streak && streak.current > 0 && streak.lastDay !== today) out.push({ id: `jn_streak_${userId}_${today}`, kind: 'streak', data: { current: streak.current } });
  }
  return out;
}
export const milestoneOf = (n: number): boolean => n > 0 && [3, 7, 14, 30, 60, 100].includes(n);

/** Décision d'envoi in-app : heures calmes puis plafond quotidien. */
export function decide(cat: Category, enabled: Record<Category, boolean>, s: Settings, hour: number, sentToday: number): 'send' | 'off' | 'quiet' | 'cap' {
  if (!enabled[cat]) return 'off';
  if (isQuiet(hour, s)) return 'quiet';
  if (sentToday >= s.dailyCap) return 'cap';
  return 'send';
}

export type NRow = { id: string; kind: string; title: string; body: string | null; data: string | null; readAt: number | null; createdAt: number };
export type Group = { key: string; category: Category; day: string; items: NRow[]; unread: number };
/** Regroupe par jour et catégorie (récent d'abord). */
export function groupNotifications(rows: NRow[]): Group[] {
  const map = new Map<string, Group>();
  for (const r of [...rows].sort((a, b) => b.createdAt - a.createdAt)) {
    const category = categoryOf(r.kind); const day = dayKey(r.createdAt); const key = `${day}|${category}`;
    const g = map.get(key) ?? { key, category, day, items: [], unread: 0 };
    g.items.push(r); if (r.readAt == null) g.unread += 1; map.set(key, g);
  }
  return [...map.values()];
}

// ---- Transports de notification système : adaptateur indisponible (expo-notifications absent) ----
export type PushChannel = 'push' | 'sms' | 'email' | 'whatsapp';
export type PushMessage = { id: string; title: string; body: string; category: Category };
export type PushResult = { delivered: false; blocked: true; simulated: true; channel: PushChannel; reason: 'adapter_unavailable' };
export interface PushTransport {
  readonly channel: PushChannel;
  readonly available: boolean;
  readonly blocked: boolean;
  requestPermission(): Promise<'unavailable'>;
  send(msg: PushMessage): Promise<PushResult>;
}
export class UnavailablePushTransport implements PushTransport {
  readonly available = false;
  readonly blocked = true;
  readonly channel: PushChannel;
  constructor(channel: PushChannel = 'push') { this.channel = channel; }
  async requestPermission(): Promise<'unavailable'> { return 'unavailable'; }
  async send(): Promise<PushResult> { return { delivered: false, blocked: true, simulated: true, channel: this.channel, reason: 'adapter_unavailable' }; }
}
export const allChannels = (): PushTransport[] => (['push', 'sms', 'email', 'whatsapp'] as PushChannel[]).map((c) => new UnavailablePushTransport(c));

/** Garde-fou d'honnêteté : refuse faux compteurs sociaux et fausse urgence dans un texte de notification. */
export function isHonestCopy(text: string): boolean {
  return !/(\d+\s*(personnes|people|pessoas)\b)|derni[eè]re chance|last chance|only \d+ left|plus que \d+|expire dans \d+ ?(min|h)|urgent|عاجل/i.test(text);
}
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
