import type { HubEntry } from '../types';

// Entrées de menu du lot a1 (identité et accès). Toutes dans « Plus » : aucune ne s'impose à l'accueil.
export const entries_a1: HubEntry[] = [
  { id: 'a1.signin', placement: 'more', route: '/account/signin', icon: 'log-in-outline', tone: 'brand', order: 10, title: (t) => t.wp_a1.hubSignin, subtitle: (t) => t.wp_a1.hubSigninSub },
  { id: 'a1.nickname', placement: 'more', route: '/account/nickname', icon: 'happy-outline', order: 11, title: (t) => t.wp_a1.hubNickname, subtitle: (t) => t.wp_a1.hubNicknameSub },
  { id: 'a1.study', placement: 'more', route: '/account/study', icon: 'options-outline', order: 12, title: (t) => t.wp_a1.hubStudy, subtitle: (t) => t.wp_a1.hubStudySub },
  { id: 'a1.guardian', placement: 'more', route: '/account/guardian', icon: 'people-outline', order: 13, title: (t) => t.wp_a1.hubGuardian, subtitle: (t) => t.wp_a1.hubGuardianSub },
  { id: 'a1.referral', placement: 'more', route: '/account/referral', icon: 'gift-outline', order: 14, title: (t) => t.wp_a1.hubReferral, subtitle: (t) => t.wp_a1.hubReferralSub },
  { id: 'a1.languages', placement: 'more', route: '/account/languages', icon: 'language-outline', order: 15, title: (t) => t.wp_a1.hubLanguages, subtitle: (t) => t.wp_a1.hubLanguagesSub },
  { id: 'a1.accessibility', placement: 'more', route: '/account/accessibility', icon: 'accessibility-outline', tone: 'success', order: 16, title: (t) => t.wp_a1.hubAccessibility, subtitle: (t) => t.wp_a1.hubAccessibilitySub },
  { id: 'a1.pin', placement: 'more', route: '/security/pin', icon: 'keypad-outline', order: 17, title: (t) => t.wp_a1.hubPin, subtitle: (t) => t.wp_a1.hubPinSub },
  { id: 'a1.sessions', placement: 'more', route: '/security/sessions', icon: 'phone-portrait-outline', order: 18, title: (t) => t.wp_a1.hubSessions, subtitle: (t) => t.wp_a1.hubSessionsSub },
  { id: 'a1.shared', placement: 'more', route: '/security/shared', icon: 'shield-half-outline', tone: 'warning', order: 19, title: (t) => t.wp_a1.hubShared, subtitle: (t) => t.wp_a1.hubSharedSub },
  { id: 'a1.profiles', placement: 'more', route: '/security/profiles', icon: 'swap-horizontal-outline', order: 20, title: (t) => t.wp_a1.hubProfiles, subtitle: (t) => t.wp_a1.hubProfilesSub },
];
