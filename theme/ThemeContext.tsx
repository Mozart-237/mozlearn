import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Appearance, StyleSheet, useColorScheme } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '../db/settings';
import { darkColors, lightColors, setTextScale, type Palette, type ThemeMode } from './tokens';
import { A11Y_DEFAULT, applyA11yToPalette, parseA11y, readingStyle, type A11yPrefs } from '../features/identity/a11y';

export type ThemePreference = 'system' | 'light' | 'dark';

type ThemeState = {
  mode: ThemeMode; // thème réellement affiché
  colors: Palette;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  toggle: () => void; // bascule clair <-> sombre
  animations: boolean;
  setAnimations: (on: boolean) => void;
  // Accessibilité (lot a1) : taille du texte, contraste, daltonisme, dyslexie
  a11y: A11yPrefs;
  setA11y: (patch: Partial<A11yPrefs>) => void;
  reading: { letterSpacing: number; lineHeightMul: number; wordSpacingHint: boolean };
};

const ThemeContext = createContext<ThemeState>({
  mode: 'light',
  colors: lightColors,
  preference: 'system',
  setPreference: () => undefined,
  toggle: () => undefined,
  animations: true,
  setAnimations: () => undefined,
  a11y: A11Y_DEFAULT,
  setA11y: () => undefined,
  reading: readingStyle(A11Y_DEFAULT),
});

function isPreference(v: string | null): v is ThemePreference {
  return v === 'system' || v === 'light' || v === 'dark';
}

// `db` est facultative : tant que la base n'est pas prête, on suit le réglage du téléphone.
export function ThemeProvider({ db, children }: { db: SQLiteDatabase | null; children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');
  const [animations, setAnim] = useState(true);
  const [a11y, setA11yState] = useState<A11yPrefs>(A11Y_DEFAULT);

  useEffect(() => {
    if (!db) return;
    let off = false;
    (async () => {
      try {
        const saved = await getSetting(db, 'theme');
        const motion = await getSetting(db, 'animations');
        if (off) return;
        if (isPreference(saved)) setPref(saved);
        if (motion === '0') setAnim(false);
        else if (motion === null) {
          // Pas de choix enregistré : on suit le réglage « réduire les animations » du téléphone
          const reduce = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
          if (!off && reduce) setAnim(false);
        }
        const savedA11y = parseA11y(await getSetting(db, 'a11y'));
        if (!off) setA11yState(savedA11y);
      } catch {
        // on garde les valeurs par défaut
      }
    })();
    return () => {
      off = true;
    };
  }, [db]);

  // Les composants natifs (clavier, alertes…) suivent aussi le choix
  // On ne touche à l'apparence native que lorsque l'utilisateur impose clair ou sombre :
  // appeler setColorScheme(null) au démarrage peut faire planter certains téléphones Android.
  const forcedRef = useRef(false);
  useEffect(() => {
    try {
      if (preference === 'system') {
        if (forcedRef.current) {
          forcedRef.current = false;
          Appearance.setColorScheme('light' as never);
          Appearance.setColorScheme(null as never);
        }
        return;
      }
      forcedRef.current = true;
      Appearance.setColorScheme(preference);
    } catch {
      // non disponible : sans conséquence
    }
  }, [preference]);

  const mode: ThemeMode = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const setPreference = useCallback(
    (pref: ThemePreference) => {
      setPref(pref);
      if (db) setSetting(db, 'theme', pref).catch(() => undefined);
    },
    [db],
  );

  const setAnimations = useCallback(
    (on: boolean) => {
      setAnim(on);
      if (db) setSetting(db, 'animations', on ? '1' : '0').catch(() => undefined);
    },
    [db],
  );

  const setA11y = useCallback(
    (patch: Partial<A11yPrefs>) => {
      setA11yState((prev) => {
        const next = { ...prev, ...patch };
        if (db) setSetting(db, 'a11y', JSON.stringify(next)).catch(() => undefined);
        return next;
      });
    },
    [db],
  );

  const toggle = useCallback(() => setPreference(mode === 'dark' ? 'light' : 'dark'), [mode, setPreference]);

  // L'échelle du texte doit être connue avant que les styles soient recalculés
  setTextScale(a11y.textScale);
  const colors = useMemo(
    () => applyA11yToPalette(mode === 'dark' ? darkColors : lightColors, a11y, mode),
    [mode, a11y],
  );
  const reading = useMemo(() => readingStyle(a11y), [a11y]);

  const value = useMemo<ThemeState>(
    () => ({
      mode,
      colors,
      preference,
      setPreference,
      toggle,
      animations,
      setAnimations,
      a11y,
      setA11y,
      reading,
    }),
    [mode, colors, preference, setPreference, toggle, animations, setAnimations, a11y, setA11y, reading],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  return useContext(ThemeContext);
}

// Écrire les styles ainsi : const useStyles = makeStyles((colors, mode) => ({ ... }));
// puis, dans le composant : const { styles, colors } = useStyles();
export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: Palette, mode: ThemeMode) => T,
) {
  return function useStyles() {
    const { colors, mode } = useTheme();
    const styles = useMemo(() => StyleSheet.create(factory(colors, mode)), [colors, mode]);
    return { styles, colors, mode };
  };
}
