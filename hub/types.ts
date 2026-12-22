import type { Messages } from '../../i18n';

export type HubPlacement = 'learn' | 'practice' | 'more' | 'home';

export type HubEntry = {
  /** identifiant unique, ex. "a1.pin" */
  id: string;
  placement: HubPlacement;
  /** route expo-router existante, ex. "/account/pin" */
  route: string;
  icon: string;
  tone?: 'brand' | 'success' | 'warning' | 'danger';
  title: (t: Messages) => string;
  subtitle?: (t: Messages) => string;
  /** tri croissant dans le placement */
  order?: number;
};
