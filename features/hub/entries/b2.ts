import type { HubEntry } from '../types';

// Entrées de menu du lot b2 (orientation, après le concours, financement, logistique)
const e = (id: string, placement: HubEntry['placement'], route: string, icon: string, order: number, key: string, tone?: HubEntry['tone']): HubEntry => ({
  id: `b2.${id}`, placement, route, icon, order, tone,
  title: (t) => (t.wp_b2 as Record<string, string>)[`hub${key}`],
  subtitle: (t) => (t.wp_b2 as Record<string, string>)[`hub${key}Sub`],
});

export const entries_b2: HubEntry[] = [
  e('test', 'learn', '/orientation/test', 'compass-outline', 30, 'Test', 'brand'),
  e('careers', 'learn', '/orientation/careers', 'briefcase-outline', 31, 'Careers'),
  e('planb', 'learn', '/orientation/planb', 'git-branch-outline', 32, 'Planb'),
  e('arrival', 'more', '/orientation/arrival', 'home-outline', 30, 'Arrival'),
  e('results', 'more', '/after/results', 'ribbon-outline', 31, 'Results', 'brand'),
  e('dossier', 'more', '/after/dossier', 'folder-outline', 32, 'Dossier'),
  e('feedback', 'more', '/after/feedback', 'chatbubbles-outline', 33, 'Feedback'),
  e('alumni', 'more', '/after/alumni', 'people-outline', 34, 'Alumni'),
  e('schol', 'more', '/funding/scholarships', 'school-outline', 35, 'Schol'),
  e('loans', 'more', '/funding/loans', 'calculator-outline', 36, 'Loans'),
  e('writing', 'more', '/funding/writing', 'create-outline', 37, 'Writing'),
  e('travel', 'more', '/logistics/travel', 'bus-outline', 38, 'Travel'),
  e('lodging', 'more', '/logistics/lodging', 'bed-outline', 39, 'Lodging'),
  e('supplies', 'more', '/logistics/supplies', 'checkbox-outline', 40, 'Supplies'),
];
