import type { HubEntry } from '../types';

// Entrées de menu du lot d1 (entraînement et évaluation)
export const entries_d1: HubEntry[] = [
  { id: 'd1.mock', placement: 'practice', route: '/mock', icon: 'timer-outline', tone: 'brand', order: 40, title: (t) => t.wp_d1.mockTitle, subtitle: (t) => t.wp_d1.mockSub },
  { id: 'd1.aptitude', placement: 'practice', route: '/mock/aptitude', icon: 'flash-outline', order: 41, title: (t) => t.wp_d1.aptTitle, subtitle: (t) => t.wp_d1.aptSub },
  { id: 'd1.qbank', placement: 'practice', route: '/qbank', icon: 'library-outline', order: 42, title: (t) => t.wp_d1.qbankTitle, subtitle: (t) => t.wp_d1.qbankSub },
  { id: 'd1.after', placement: 'practice', route: '/mock/after', icon: 'analytics-outline', tone: 'success', order: 43, title: (t) => t.wp_d1.afterTitle, subtitle: (t) => t.wp_d1.afterSub },
  { id: 'd1.quality', placement: 'more', route: '/qbank/quality', icon: 'shield-checkmark-outline', order: 44, title: (t) => t.wp_d1.qualityTitle },
];
