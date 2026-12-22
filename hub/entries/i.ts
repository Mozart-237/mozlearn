import type { HubEntry } from '../types';

// Entrées de menu du lot i (Premium et paiements)
export const entries_i: HubEntry[] = [
  { id: 'i.payments', placement: 'more', route: '/payments', icon: 'card-outline', tone: 'brand', order: 90, title: (t) => t.wp_i.hubTitle, subtitle: (t) => t.wp_i.hubSub },
  { id: 'i.history', placement: 'more', route: '/payments/history', icon: 'receipt-outline', order: 91, title: (t) => t.wp_i.hTitle, subtitle: (t) => t.wp_i.pHistory },
];
