import type { HubEntry } from '../types';

// Entrées de menu du lot b1 (catalogue des concours + intégrité)
export const entries_b1: HubEntry[] = [
  { id: 'b1.explore', placement: 'learn', route: '/catalog/explore', icon: 'search-outline', tone: 'brand', order: 20, title: (t) => t.wp_b1.hubExplore, subtitle: (t) => t.wp_b1.hubExploreSub },
  { id: 'b1.calendar', placement: 'learn', route: '/catalog/calendar', icon: 'calendar-outline', order: 21, title: (t) => t.wp_b1.hubCalendar, subtitle: (t) => t.wp_b1.hubCalendarSub },
  { id: 'b1.plan', placement: 'learn', route: '/catalog/plan', icon: 'layers-outline', order: 22, title: (t) => t.wp_b1.hubPlan, subtitle: (t) => t.wp_b1.hubPlanSub },
  { id: 'b1.compare', placement: 'more', route: '/catalog/compare', icon: 'git-compare-outline', order: 20, title: (t) => t.wp_b1.hubCompare, subtitle: (t) => t.wp_b1.hubCompareSub },
  { id: 'b1.eligibility', placement: 'more', route: '/catalog/eligibility', icon: 'checkmark-circle-outline', order: 21, title: (t) => t.wp_b1.hubEligibility, subtitle: (t) => t.wp_b1.hubEligibilitySub },
  { id: 'b1.updates', placement: 'more', route: '/catalog/updates', icon: 'refresh-outline', order: 22, title: (t) => t.wp_b1.hubUpdates, subtitle: (t) => t.wp_b1.hubUpdatesSub },
  { id: 'b1.reference', placement: 'more', route: '/catalog/reference', icon: 'grid-outline', order: 23, title: (t) => t.wp_b1.hubReference, subtitle: (t) => t.wp_b1.hubReferenceSub },
  { id: 'b1.watch', placement: 'more', route: '/catalog/watch', icon: 'shield-checkmark-outline', tone: 'warning', order: 24, title: (t) => t.wp_b1.hubWatch, subtitle: (t) => t.wp_b1.hubWatchSub },
  { id: 'b1.integrity', placement: 'more', route: '/catalog/integrity', icon: 'lock-closed-outline', order: 25, title: (t) => t.wp_b1.hubIntegrity, subtitle: (t) => t.wp_b1.hubIntegritySub },
];
