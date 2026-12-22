import type { HubEntry } from '../types';

// Entrées de menu du lot c1
export const entries_c1: HubEntry[] = [
  { id: 'c1.study', placement: 'learn', route: '/study', icon: 'library-outline', tone: 'brand', order: 20,
    title: (t) => t.wp_c1.hubStudyTitle, subtitle: (t) => t.wp_c1.hubStudySub },
  { id: 'c1.cards', placement: 'practice', route: '/study/cards', icon: 'albums-outline', order: 30,
    title: (t) => t.wp_c1.hubCardsTitle, subtitle: (t) => t.wp_c1.hubCardsSub },
  { id: 'c1.qcm', placement: 'practice', route: '/study/qcm', icon: 'help-circle-outline', tone: 'warning', order: 31,
    title: (t) => t.wp_c1.hubQcmTitle, subtitle: (t) => t.wp_c1.hubQcmSub },
  { id: 'c1.stats', placement: 'more', route: '/study/stats', icon: 'bar-chart-outline', order: 30,
    title: (t) => t.wp_c1.hubStatsTitle, subtitle: (t) => t.wp_c1.hubStatsSub },
  { id: 'c1.search', placement: 'more', route: '/study/search', icon: 'search-outline', order: 31,
    title: (t) => t.wp_c1.hubSearchTitle, subtitle: (t) => t.wp_c1.hubSearchSub },
  { id: 'c1.notes', placement: 'more', route: '/study/notes', icon: 'bookmarks-outline', order: 32,
    title: (t) => t.wp_c1.hubNotesTitle, subtitle: (t) => t.wp_c1.hubNotesSub },
];
