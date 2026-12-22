import type { HubEntry } from '../types';

// Entrées de menu du lot j2 (support, croissance, feuille de route)
export const entries_j2: HubEntry[] = [
  { id: 'j2.support', placement: 'more', route: '/support', icon: 'help-buoy-outline', order: 94, title: (t) => t.wp_j2.hubSupport, subtitle: (t) => t.wp_j2.hubSupportSub },
  { id: 'j2.growth', placement: 'more', route: '/growth', icon: 'share-social-outline', order: 95, title: (t) => t.wp_j2.hubGrowth, subtitle: (t) => t.wp_j2.hubGrowthSub },
  { id: 'j2.roadmap', placement: 'more', route: '/growth/roadmap', icon: 'map-outline', order: 96, title: (t) => t.wp_j2.hubRoadmap, subtitle: (t) => t.wp_j2.hubRoadmapSub },
];
