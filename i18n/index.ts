import { fr, type Messages as BaseMessages } from './fr';
import { en } from './en';
import { ar } from './ar';
import { pt } from './pt';
import type { Lang } from './lang';
import { learnMessages, type LearnMessages } from './learn';
import { practiceMessages, type PracticeMessages } from './practice';
import { progressMessages, type ProgressMessages } from './progress';
import { communityMessages, type CommunityMessages } from './community';
import { premiumMessages, type PremiumMessages } from './premium';
import { accountMessages, type AccountMessages } from './account';
import { toolsMessages, type ToolsMessages } from './tools';
import { mainMessages, type MainMessages } from './main';
import { identityMessages, type IdentityMessages } from './identity';
import { catalogMessages, type CatalogMessages } from './catalog';
import { studyMessages, type StudyMessages } from './study';
import { appearanceMessages, type AppearanceMessages } from './appearance';
import { exercisesMessages, type ExercisesMessages } from './exercises';
import { hubMessages, type HubMessages } from './hub';
import { wp_a1Messages, type Wp_A1Messages } from './wp/a1';
import { wp_b1Messages, type Wp_B1Messages } from './wp/b1';
import { wp_b2Messages, type Wp_B2Messages } from './wp/b2';
import { wp_c1Messages, type Wp_C1Messages } from './wp/c1';
import { wp_c2Messages, type Wp_C2Messages } from './wp/c2';
import { wp_c3Messages, type Wp_C3Messages } from './wp/c3';
import { wp_d1Messages, type Wp_D1Messages } from './wp/d1';
import { wp_d2Messages, type Wp_D2Messages } from './wp/d2';
import { wp_eMessages, type Wp_EMessages } from './wp/e';
import { wp_fMessages, type Wp_FMessages } from './wp/f';
import { wp_g1Messages, type Wp_G1Messages } from './wp/g1';
import { wp_g2Messages, type Wp_G2Messages } from './wp/g2';
import { wp_g3Messages, type Wp_G3Messages } from './wp/g3';
import { wp_hMessages, type Wp_HMessages } from './wp/h';
import { wp_iMessages, type Wp_IMessages } from './wp/i';
import { wp_jMessages, type Wp_JMessages } from './wp/j';
import { wp_j2Messages, type Wp_J2Messages } from './wp/j2';
import { wp_lMessages, type Wp_LMessages } from './wp/l';

export type { Lang } from './lang';

export type Messages = BaseMessages &
  LearnMessages &
  PracticeMessages &
  ProgressMessages &
  CommunityMessages &
  PremiumMessages &
  AccountMessages &
  ToolsMessages &
  MainMessages &
  IdentityMessages &
  CatalogMessages &
  StudyMessages &
  AppearanceMessages &
  ExercisesMessages &
  HubMessages &
  Wp_A1Messages &
  Wp_B1Messages &
  Wp_B2Messages &
  Wp_C1Messages &
  Wp_C2Messages &
  Wp_C3Messages &
  Wp_D1Messages &
  Wp_D2Messages &
  Wp_EMessages &
  Wp_FMessages &
  Wp_G1Messages &
  Wp_G2Messages &
  Wp_G3Messages &
  Wp_HMessages &
  Wp_IMessages &
  Wp_JMessages &
  Wp_J2Messages &
  Wp_LMessages;

export const LANGUAGES: { code: Lang; label: string; rtl: boolean }[] = [
  { code: 'fr', label: 'Français', rtl: false },
  { code: 'en', label: 'English', rtl: false },
  { code: 'ar', label: 'العربية', rtl: true },
  { code: 'pt', label: 'Português', rtl: false },
];

const base: Record<Lang, BaseMessages> = { fr, en, ar, pt };

function build(lang: Lang): Messages {
  return {
    ...base[lang],
    ...learnMessages[lang],
    ...practiceMessages[lang],
    ...progressMessages[lang],
    ...communityMessages[lang],
    ...premiumMessages[lang],
    ...accountMessages[lang],
    ...toolsMessages[lang],
    ...mainMessages[lang],
    ...identityMessages[lang],
    ...catalogMessages[lang],
    ...studyMessages[lang],
    ...appearanceMessages[lang],
    ...exercisesMessages[lang],
    ...hubMessages[lang],
    ...wp_a1Messages[lang],
    ...wp_b1Messages[lang],
    ...wp_b2Messages[lang],
    ...wp_c1Messages[lang],
    ...wp_c2Messages[lang],
    ...wp_c3Messages[lang],
    ...wp_d1Messages[lang],
    ...wp_d2Messages[lang],
    ...wp_eMessages[lang],
    ...wp_fMessages[lang],
    ...wp_g1Messages[lang],
    ...wp_g2Messages[lang],
    ...wp_g3Messages[lang],
    ...wp_hMessages[lang],
    ...wp_iMessages[lang],
    ...wp_jMessages[lang],
    ...wp_j2Messages[lang],
    ...wp_lMessages[lang],
  };
}

const dictionaries: Record<Lang, Messages> = {
  fr: build('fr'),
  en: build('en'),
  ar: build('ar'),
  pt: build('pt'),
};

export function getMessages(lang: Lang): Messages {
  return dictionaries[lang] ?? dictionaries.fr;
}

export function isRTL(lang: Lang): boolean {
  return lang === 'ar';
  }
