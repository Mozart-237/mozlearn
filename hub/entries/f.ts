import type { HubEntry } from '../types';

// Entrées de menu du lot f (suivi & analytique, impact & gouvernance)
export const entries_f: HubEntry[] = [
  { id: 'f.dashboard', placement: 'practice', route: '/analytics', icon: 'stats-chart-outline', tone: 'brand', order: 70, title: (t) => t.wp_f.hubDashTitle, subtitle: (t) => t.wp_f.hubDashSub },
  { id: 'f.goals', placement: 'practice', route: '/analytics/goals', icon: 'flag-outline', tone: 'success', order: 71, title: (t) => t.wp_f.hubGoalsTitle, subtitle: (t) => t.wp_f.hubGoalsSub },
  { id: 'f.reports', placement: 'more', route: '/analytics/reports', icon: 'document-text-outline', order: 70, title: (t) => t.wp_f.hubReportsTitle, subtitle: (t) => t.wp_f.hubReportsSub },
  { id: 'f.impact', placement: 'more', route: '/impact', icon: 'shield-checkmark-outline', order: 71, title: (t) => t.wp_f.hubImpactTitle, subtitle: (t) => t.wp_f.hubImpactSub },
];
