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
  StudyMessages;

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
