import type { HubEntry } from '../types';

// Entrées de menu du lot g2 (tutorat, classes virtuelles, mentorat)
export const entries_g2: HubEntry[] = [
  { id: 'g2.tutors', placement: 'more', route: '/tutoring', icon: 'school-outline', tone: 'brand', order: 83, title: (t) => t.wp_g2.hubTutorsTitle, subtitle: (t) => t.wp_g2.hubTutorsSub },
  { id: 'g2.classroom', placement: 'more', route: '/tutoring/classroom', icon: 'videocam-outline', order: 84, title: (t) => t.wp_g2.hubClassTitle, subtitle: (t) => t.wp_g2.hubClassSub },
  { id: 'g2.mentor', placement: 'more', route: '/tutoring/mentorship', icon: 'ribbon-outline', order: 85, title: (t) => t.wp_g2.hubMentorTitle, subtitle: (t) => t.wp_g2.hubMentorSub },
];
