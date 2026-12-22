import type { HubEntry } from '../types';

// Entrées de menu du lot e (intelligence artificielle)
export const entries_e: HubEntry[] = [
  { id: 'e.chat', placement: 'learn', route: '/ai', icon: 'sparkles-outline', tone: 'brand', order: 60, title: (t) => t.wp_e.hubChatTitle, subtitle: (t) => t.wp_e.hubChatSub },
  { id: 'e.insights', placement: 'practice', route: '/ai/insights', icon: 'analytics-outline', tone: 'success', order: 60, title: (t) => t.wp_e.hubInsightsTitle, subtitle: (t) => t.wp_e.hubInsightsSub },
  { id: 'e.studio', placement: 'more', route: '/ai/studio', icon: 'document-text-outline', order: 60, title: (t) => t.wp_e.hubStudioTitle, subtitle: (t) => t.wp_e.hubStudioSub },
  { id: 'e.journal', placement: 'more', route: '/ai/journal', icon: 'shield-checkmark-outline', order: 61, title: (t) => t.wp_e.hubJournalTitle, subtitle: (t) => t.wp_e.hubJournalSub },
];
