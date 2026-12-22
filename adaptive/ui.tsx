// Lot c2 : aides d'interface partagées (chargement, page, bandeaux) pour app/adaptive, app/gamify et app/method.
import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Skeleton } from '../../components/ui/Display';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { currentUserId } from '../postexam2/store';
import { todayLocal } from '../onboarding/repository';

export { todayLocal };

/** Charge des données pour l'utilisateur courant ; recharge au retour sur l'écran. */
export function useLoad<T>(fn: (db: SQLiteDatabase, userId: string) => Promise<T>, deps: unknown[] = []) {
  const { db } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const run = useCallback(() => {
    if (!db) return () => {};
    let off = false;
    setFailed(false);
    (async () => {
      const uid = await currentUserId(db);
      if (!uid) throw new Error('no user');
      return fn(db, uid);
    })().then((v) => { if (!off) setData(v); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, tick, ...deps]);
  useFocusEffect(run);
  return { data, failed, reload: () => setTick((n) => n + 1) };
}

export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { t } = useApp();
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} onBack={() => router.back()} backLabel={t.wp_c2.back} />
      {children}
    </Screen>
  );
}

export function Body<T>({ state, children }: { state: { data: T | null; failed: boolean; reload: () => void }; children: (d: T) => React.ReactNode }) {
  const { t } = useApp();
  if (state.failed) return <StateView kind="error" title={t.wp_c2.error} actionLabel={t.wp_c2.retry} onAction={state.reload} />;
  if (state.data === null) {
    return (
      <View accessibilityLabel={t.wp_c2.loading} style={{ gap: spacing.md }}>
        <Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} />
      </View>
    );
  }
  return <>{children(state.data)}</>;
}

export function Banner({ text }: { text: string }) {
  const { styles } = useStyles();
  return <View style={styles.banner} accessibilityRole="alert"><Text style={styles.bannerText}>{text}</Text></View>;
}

export function Note({ text }: { text: string }) {
  const { styles } = useStyles();
  return <Text style={styles.small}>{text}</Text>;
}

export const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  big: { color: colors.text, fontSize: 28, fontWeight: '800' },
  onHero: { color: colors.onHero, fontSize: font.body, fontWeight: '700' },
  onHeroBig: { color: colors.onHero, fontSize: 28, fontWeight: '800' },
  mono: { color: colors.text, fontSize: font.body, fontFamily: 'monospace', lineHeight: 22 },
  banner: { backgroundColor: colors.warningSoft, borderColor: colors.warning, borderWidth: 1, borderRadius: 12, padding: spacing.md },
  bannerText: { color: colors.text, fontSize: font.small, lineHeight: 20, fontWeight: '600' },
}));
