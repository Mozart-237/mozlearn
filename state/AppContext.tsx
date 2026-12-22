import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { I18nManager } from 'react-native';
import { getLocales } from 'expo-localization';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '../db/init';
import { crumb } from '../db/crumb';
import { getSetting, setSetting } from '../db/settings';
import { getMessages, isRTL, type Lang, type Messages } from '../i18n';
import { flowMessages, type FlowMessages } from '../i18n/flow';

export type Draft = {
  countryId: string | null;
  examId: string | null;
  diagnosticRatio: number | null;
  examDate: string;
  dailyMinutes: number;
  displayName: string;
};

const EMPTY_DRAFT: Draft = {
  countryId: null,
  examId: null,
  diagnosticRatio: null,
  examDate: '',
  dailyMinutes: 60,
  displayName: '',
};

const SUPPORTED: Lang[] = ['fr', 'en', 'ar', 'pt'];
const LAUNCH_RTL = I18nManager.isRTL;

function isLang(value: string | null): value is Lang {
  return value !== null && (SUPPORTED as string[]).includes(value);
}

function systemLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode ?? 'fr';
    return isLang(code) ? code : 'fr';
  } catch {
    return 'fr';
  }
}

// Android lit le sens de l'écriture au démarrage : on le programme pour le prochain lancement
function applyDirection(lang: Lang): void {
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== isRTL(lang)) {
    I18nManager.forceRTL(isRTL(lang));
  }
}

type AppState = {
  ready: boolean;
  error: string | null;
  db: SQLiteDatabase | null;
  lang: Lang;
  t: Messages & FlowMessages;
  onboarded: boolean;
  restartNeeded: boolean;
  draft: Draft;
  setLang: (lang: Lang) => Promise<void>;
  updateDraft: (patch: Partial<Draft>) => void;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  retry: () => void;
};

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>('fr');
  const [onboarded, setOnboarded] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setError(null);
        const database = await initDatabase();
        const saved = await getSetting(database, 'lang');
        const initial = isLang(saved) ? saved : systemLang();
        const done = (await getSetting(database, 'onboarded')) === '1';
        if (cancelled) return;
        applyDirection(initial);
        setDb(database);
        setLangState(initial);
        setOnboarded(done);
        crumb('app:ready');
        setReady(true);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const setLang = useCallback(
    async (next: Lang) => {
      setLangState(next);
      applyDirection(next);
      if (db) await setSetting(db, 'lang', next);
    },
    [db],
  );

  const updateDraft = useCallback((patch: Partial<Draft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  }, []);

  const completeOnboarding = useCallback(async () => {
    if (db) await setSetting(db, 'onboarded', '1');
    setOnboarded(true);
  }, [db]);

  const resetOnboarding = useCallback(async () => {
    if (db) await setSetting(db, 'onboarded', '0');
    setDraft(EMPTY_DRAFT);
    setOnboarded(false);
  }, [db]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const t = useMemo(() => ({ ...getMessages(lang), ...flowMessages[lang] }), [lang]);

  const value: AppState = {
    ready,
    error,
    db,
    lang,
    t,
    onboarded,
    restartNeeded: isRTL(lang) !== LAUNCH_RTL,
    draft,
    setLang,
    updateDraft,
    completeOnboarding,
    resetOnboarding,
    retry,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp doit être utilisé dans AppProvider');
  return context;
}
