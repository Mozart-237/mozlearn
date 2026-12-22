import type { HubEntry } from '../types';

// Entrées de menu du lot h
export const entries_h: HubEntry[] = [
  { id: 'h.downloads', placement: 'more', route: '/offline/downloads', icon: 'cloud-download-outline', tone: 'brand', order: 50,
    title: (t) => t.wp_h.hubDlTitle, subtitle: (t) => t.wp_h.hubDlSub },
  { id: 'h.data', placement: 'more', route: '/offline/data', icon: 'battery-half-outline', order: 51,
    title: (t) => t.wp_h.hubDataTitle, subtitle: (t) => t.wp_h.hubDataSub },
  { id: 'h.sync', placement: 'more', route: '/offline/sync', icon: 'sync-outline', order: 52,
    title: (t) => t.wp_h.hubSyncTitle, subtitle: (t) => t.wp_h.hubSyncSub },
];
