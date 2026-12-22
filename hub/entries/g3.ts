import type { HubEntry } from '../types';

// Entrées de menu du lot g3 (espace parent, espace école, ouverture)
export const entries_g3: HubEntry[] = [
  { id: 'g3.guardian', placement: 'more', route: '/guardian', icon: 'people-outline', tone: 'brand', order: 86, title: (t) => t.wp_g3.hubGuardTitle, subtitle: (t) => t.wp_g3.hubGuardSub },
  { id: 'g3.school', placement: 'more', route: '/school', icon: 'business-outline', order: 87, title: (t) => t.wp_g3.hubSchoolTitle, subtitle: (t) => t.wp_g3.hubSchoolSub },
  { id: 'g3.ecosystem', placement: 'more', route: '/ecosystem', icon: 'git-network-outline', order: 88, title: (t) => t.wp_g3.hubEcoTitle, subtitle: (t) => t.wp_g3.hubEcoSub },
];
