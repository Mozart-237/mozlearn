import type { HubEntry } from '../types';

// Entrées de menu du lot c2 (parcours adaptatif, gamification, méthodologie)
const e = (id: string, placement: HubEntry['placement'], route: string, icon: string, order: number, key: string, tone?: HubEntry['tone']): HubEntry => ({
  id: `c2.${id}`, placement, route, icon, order, tone,
  title: (t) => (t.wp_c2 as Record<string, string>)[`hub${key}`],
  subtitle: (t) => (t.wp_c2 as Record<string, string>)[`hub${key}Sub`],
});

export const entries_c2: HubEntry[] = [
  e('adaptive', 'learn', '/adaptive', 'git-compare-outline', 50, 'Adaptive', 'brand'),
  e('week', 'learn', '/adaptive/week', 'calendar-outline', 51, 'Week'),
  e('special', 'learn', '/adaptive/special', 'flag-outline', 52, 'Special'),
  e('memos', 'learn', '/adaptive/memos', 'document-text-outline', 53, 'Memos'),
  e('eve', 'learn', '/adaptive/eve', 'moon-outline', 54, 'Eve'),
  e('method', 'learn', '/method', 'bulb-outline', 55, 'Method'),
  e('qcm', 'practice', '/method/qcm', 'calculator-outline', 50, 'Qcm'),
  e('time', 'practice', '/method/time', 'timer-outline', 51, 'Time'),
  e('gamify', 'more', '/gamify', 'flame-outline', 50, 'Gamify', 'brand'),
  e('badges', 'more', '/gamify/badges', 'ribbon-outline', 51, 'Badges'),
  e('ranking', 'more', '/gamify/ranking', 'podium-outline', 52, 'Ranking'),
];
