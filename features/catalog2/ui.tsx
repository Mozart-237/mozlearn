// Lot b1 : aides d'interface partagées par les écrans du catalogue 2.
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { spacing } from '../../theme/tokens';

export function useLoad<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: unknown[] = []) {
  const { db } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => {
    if (!db) return () => {};
    let off = false;
    setFailed(false);
    fn(db).then((v) => { if (!off) setData(v); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, tick, ...deps]);
  useFocusEffect(run);
  return { data, failed, reload: () => setTick((n) => n + 1), setData };
}

export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { t } = useApp();
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} onBack={() => router.back()} backLabel={t.wp_b1.back} />
      {children}
    </Screen>
  );
}

/** Affiche squelette / erreur / contenu selon l'état d'un chargement. */
export function Body<T>({ state, children }: { state: { data: T | null; failed: boolean; reload: () => void }; children: (d: T) => React.ReactNode }) {
  const { t } = useApp();
  if (state.failed) return <StateView kind="error" title={t.wp_b1.error} actionLabel={t.wp_b1.retry} onAction={state.reload} />;
  if (state.data === null) {
    return (
      <View accessibilityLabel={t.wp_b1.loading} style={{ gap: spacing.md }}>
        <Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} />
      </View>
    );
  }
  return <>{children(state.data)}</>;
}

export function go(router: ReturnType<typeof useRouter>, path: string) {
  router.push(path as never);
}

export function fmtDate(d: string, lang: string): string {
  const [y, m, day] = d.split('-').map(Number);
  if (!y || !m) return d;
  try {
    return new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString(lang, day ? { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' } : { timeZone: 'UTC', month: 'long', year: 'numeric' });
  } catch { return d; }
}
