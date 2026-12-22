import type { HubEntry } from '../types';

// Entrées de menu du lot j (notifications, bien-être)
export const entries_j: HubEntry[] = [
  { id: 'j.notify', placement: 'more', route: '/notify', icon: 'notifications-outline', order: 92, title: (t) => t.wp_j.hubNotify, subtitle: (t) => t.wp_j.hubNotifySub },
  { id: 'j.wellbeing', placement: 'more', route: '/wellbeing', icon: 'heart-outline', tone: 'success', order: 93, title: (t) => t.wp_j.hubWell, subtitle: (t) => t.wp_j.hubWellSub },
];
