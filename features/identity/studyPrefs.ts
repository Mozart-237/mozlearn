// Contraintes d'étude, disponibilités, objectif de score : logique pure.

export const NETWORKS = ['good', 'unstable', 'rare'] as const;
export const DEVICES = ['recent', 'basic', 'shared'] as const;
export const DATA_BUDGETS = ['free', 'limited', 'wifi_only'] as const;
export const POWER = ['stable', 'cuts'] as const;
export type Network = (typeof NETWORKS)[number];
export type DeviceKind = (typeof DEVICES)[number];
export type DataBudget = (typeof DATA_BUDGETS)[number];
export type PowerKind = (typeof POWER)[number];

export type Constraints = { network: Network | null; device: DeviceKind | null; data: DataBudget | null; power: PowerKind | null };
export const EMPTY_CONSTRAINTS: Constraints = { network: null, device: null, data: null, power: null };

const pick = <T extends string>(list: readonly T[], v: unknown): T | null =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null;

export function parseConstraints(json: string | null): Constraints {
  if (!json) return { ...EMPTY_CONSTRAINTS };
  try {
    const r = JSON.parse(json) as Record<string, unknown>;
    return { network: pick(NETWORKS, r.network), device: pick(DEVICES, r.device), data: pick(DATA_BUDGETS, r.data), power: pick(POWER, r.power) };
  } catch {
    return { ...EMPTY_CONSTRAINTS };
  }
}

export type Adaptation = 'downloadFirst' | 'wifiOnlyDownloads' | 'lightAnimations' | 'shortSessions' | 'autoSave';

// Recommandations explicables : chaque contrainte déclarée mène à des adaptations nommées.
export function adaptationsFor(c: Constraints): Adaptation[] {
  const out = new Set<Adaptation>();
  if (c.network === 'unstable' || c.network === 'rare') out.add('downloadFirst');
  if (c.data === 'limited' || c.data === 'wifi_only') { out.add('wifiOnlyDownloads'); out.add('downloadFirst'); }
  if (c.device === 'basic') out.add('lightAnimations');
  if (c.power === 'cuts') { out.add('shortSessions'); out.add('autoSave'); }
  return [...out];
}

// ---------- Disponibilités hebdomadaires ----------
export const DAYS = [0, 1, 2, 3, 4, 5, 6] as const; // 0 = lundi
export const SLOTS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type Slot = (typeof SLOTS)[number];
export type Availability = Record<number, Slot[]>;

export function parseAvailability(json: string | null): Availability {
  const out: Availability = {};
  if (!json) return out;
  try {
    const r = JSON.parse(json) as Record<string, unknown>;
    for (const d of DAYS) {
      const v = r[String(d)];
      if (Array.isArray(v)) {
        const slots = SLOTS.filter((s) => v.includes(s));
        if (slots.length) out[d] = slots;
      }
    }
  } catch {
    return {};
  }
  return out;
}

export function toggleSlot(av: Availability, day: number, slot: Slot): Availability {
  const cur = av[day] ?? [];
  const next = cur.includes(slot) ? cur.filter((s) => s !== slot) : SLOTS.filter((s) => s === slot || cur.includes(s));
  const copy = { ...av };
  if (next.length) copy[day] = next;
  else delete copy[day];
  return copy;
}

export function availabilitySummary(av: Availability): { days: number; slots: number } {
  const days = Object.keys(av).length;
  return { days, slots: Object.values(av).reduce((n, s) => n + s.length, 0) };
}

// ---------- Objectif de score ou de rang ----------
export type TargetKind = 'score' | 'rank';
export type Target = { kind: TargetKind; value: number; scale: number | null };
export const SCORE_SCALES = [10, 20, 100] as const;

export type TargetCheck = { ok: true; target: Target } | { ok: false; reason: 'number' | 'range' };

export function checkTarget(kind: TargetKind, raw: string, scale: number = 20): TargetCheck {
  const n = Number(raw.trim().replace(',', '.'));
  if (!raw.trim() || !Number.isFinite(n)) return { ok: false, reason: 'number' };
  if (kind === 'rank') {
    return Number.isInteger(n) && n >= 1 && n <= 1_000_000 ? { ok: true, target: { kind, value: n, scale: null } } : { ok: false, reason: 'range' };
  }
  return n > 0 && n <= scale ? { ok: true, target: { kind, value: Math.round(n * 100) / 100, scale } } : { ok: false, reason: 'range' };
}
