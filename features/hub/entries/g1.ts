import type { HubEntry } from '../types';

// Entrées de menu du lot g1 (communauté, sécurité des échanges)
export const entries_g1: HubEntry[] = [
  { id: 'g1.community', placement: 'more', route: '/community', icon: 'people-outline', tone: 'brand', order: 80, title: (t) => t.wp_g1.hubCommTitle, subtitle: (t) => t.wp_g1.hubCommSub },
  { id: 'g1.forum', placement: 'more', route: '/community/forum', icon: 'chatbubbles-outline', order: 81, title: (t) => t.wp_g1.hubForumTitle, subtitle: (t) => t.wp_g1.hubForumSub },
  { id: 'g1.safety', placement: 'more', route: '/community/safety', icon: 'shield-half-outline', tone: 'success', order: 82, title: (t) => t.wp_g1.hubSafetyTitle, subtitle: (t) => t.wp_g1.hubSafetySub },
];
