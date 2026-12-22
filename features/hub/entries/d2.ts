import type { HubEntry } from '../types';

// Entrées de menu du lot d2 (épreuves écrites et orales)
export const entries_d2: HubEntry[] = [
  { id: 'd2.written', placement: 'practice', route: '/written', icon: 'create-outline', tone: 'brand', order: 50, title: (t) => t.wp_d2.writtenTitle, subtitle: (t) => t.wp_d2.writtenSub },
  { id: 'd2.oral', placement: 'practice', route: '/oral', icon: 'chatbubbles-outline', order: 51, title: (t) => t.wp_d2.oralTitle, subtitle: (t) => t.wp_d2.oralSub },
  { id: 'd2.progress', placement: 'practice', route: '/written/progress', icon: 'trending-up-outline', tone: 'success', order: 52, title: (t) => t.wp_d2.progressTitle, subtitle: (t) => t.wp_d2.progressSub },
];
