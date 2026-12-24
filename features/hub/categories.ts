import { HUB_ENTRIES } from './registry';
import type { HubEntry } from './types';

// Icône et couleur de chaque groupe du menu (clé = préfixe de l'identifiant d'entrée)
export const GROUP_STYLE: Record<string, { icon: string; tone: 'primary' | 'brand' | 'success' | 'warning' | 'danger' }> = {
  b1: { icon: 'ribbon', tone: 'primary' },
  c1: { icon: 'book', tone: 'brand' },
  l: { icon: 'library', tone: 'success' },
  d1: { icon: 'stopwatch', tone: 'danger' },
  d2: { icon: 'create', tone: 'warning' },
  c3: { icon: 'construct', tone: 'primary' },
  c2: { icon: 'sparkles', tone: 'brand' },
  e: { icon: 'bulb', tone: 'warning' },
  f: { icon: 'stats-chart', tone: 'success' },
  b2: { icon: 'compass', tone: 'primary' },
  g1: { icon: 'people', tone: 'brand' },
  g2: { icon: 'school', tone: 'success' },
  g3: { icon: 'business', tone: 'primary' },
  h: { icon: 'cloud-download', tone: 'warning' },
  i: { icon: 'card', tone: 'brand' },
  j: { icon: 'notifications', tone: 'danger' },
  j2: { icon: 'help-buoy', tone: 'success' },
  a1: { icon: 'shield-checkmark', tone: 'primary' },
};

export const GROUP_ORDER = ['b1', 'c1', 'l', 'd1', 'd2', 'c3', 'c2', 'e', 'f', 'b2', 'g1', 'g2', 'g3', 'h', 'i', 'j', 'j2', 'a1'];

export function groupOf(entry: HubEntry): string {
  return entry.id.split('.')[0];
}

export function entriesOfGroup(group: string): HubEntry[] {
  return HUB_ENTRIES.filter((e) => groupOf(e) === group).sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
}

export function nonEmptyGroups(): string[] {
  const present = new Set(HUB_ENTRIES.map(groupOf));
  return GROUP_ORDER.filter((g) => present.has(g));
}

export function entryById(id: string): HubEntry | undefined {
  return HUB_ENTRIES.find((e) => e.id === id);
}
