import type { HubEntry } from '../types';

// Entrées de menu du lot l (matières, formats, documents, frais, erreurs, préparation physique)
export const entries_l: HubEntry[] = [
  { id: 'l.subjects', placement: 'learn', route: '/l/subjects', icon: 'library-outline', order: 60, title: (t) => t.wp_l.hubSubjects, subtitle: (t) => t.wp_l.hubSubjectsSub },
  { id: 'l.formats', placement: 'learn', route: '/l/formats', icon: 'albums-outline', order: 61, title: (t) => t.wp_l.hubFormats, subtitle: (t) => t.wp_l.hubFormatsSub },
  { id: 'l.errors', placement: 'practice', route: '/l/errors', icon: 'alert-circle-outline', order: 60, title: (t) => t.wp_l.hubErrors, subtitle: (t) => t.wp_l.hubErrorsSub },
  { id: 'l.physical', placement: 'practice', route: '/l/physical', icon: 'fitness-outline', order: 61, title: (t) => t.wp_l.hubPhys, subtitle: (t) => t.wp_l.hubPhysSub },
  { id: 'l.docs', placement: 'more', route: '/l/documents', icon: 'document-text-outline', order: 97, title: (t) => t.wp_l.hubDocs, subtitle: (t) => t.wp_l.hubDocsSub },
  { id: 'l.fees', placement: 'more', route: '/l/fees', icon: 'card-outline', order: 98, title: (t) => t.wp_l.hubFees, subtitle: (t) => t.wp_l.hubFeesSub },
];
