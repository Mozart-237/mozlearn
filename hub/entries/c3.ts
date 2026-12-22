import type { HubEntry } from '../types';

// Entrées de menu du lot c3 (outils d'étude)
const e = (id: string, placement: HubEntry['placement'], route: string, icon: string, order: number, key: string, tone?: HubEntry['tone']): HubEntry => ({
  id: `c3.${id}`, placement, route, icon, order, tone,
  title: (t) => (t.wp_c3 as Record<string, string>)[`hub${key}`],
  subtitle: (t) => (t.wp_c3 as Record<string, string>)[`hub${key}Sub`],
});

export const entries_c3: HubEntry[] = [
  e('index', 'learn', '/tools', 'construct-outline', 60, 'Index', 'brand'),
  e('calc', 'practice', '/tools/calc', 'calculator-outline', 60, 'Calc'),
  e('equation', 'learn', '/tools/equation', 'infinite-outline', 61, 'Equation'),
  e('board', 'learn', '/tools/board', 'brush-outline', 62, 'Board'),
  e('periodic', 'learn', '/tools/periodic', 'flask-outline', 63, 'Periodic'),
  e('units', 'practice', '/tools/units', 'swap-horizontal-outline', 61, 'Units'),
  e('glossary', 'learn', '/tools/glossary', 'book-outline', 64, 'Glossary'),
  e('pomodoro', 'practice', '/tools/pomodoro', 'timer-outline', 62, 'Pomodoro'),
  e('audio', 'more', '/tools/audio', 'volume-high-outline', 60, 'Audio'),
];
