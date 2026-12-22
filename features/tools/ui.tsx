// Lot c3 : aides d'interface partagées par app/tools/*.
import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Skeleton } from '../../components/ui/Display';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { MIN_TOUCH, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { currentUserId } from '../postexam2/store';

export const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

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

/** Identifiant de l'utilisateur courant (null tant que inconnu) pour les écritures. */
export function useUserId(): string | null {
  const { db } = useApp();
  const [uid, setUid] = useState<string | null>(null);
  React.useEffect(() => {
    let off = false;
    if (db) currentUserId(db).then((u) => { if (!off) setUid(u); }).catch(() => {});
    return () => { off = true; };
  }, [db]);
  return uid;
}

export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { t } = useApp();
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} onBack={() => router.back()} backLabel={t.wp_c3.back} />
      {children}
    </Screen>
  );
}

export function Body<T>({ state, children }: { state: { data: T | null; failed: boolean; reload: () => void }; children: (d: T) => React.ReactNode }) {
  const { t } = useApp();
  if (state.failed) return <StateView kind="error" title={t.wp_c3.error} actionLabel={t.wp_c3.retry} onAction={state.reload} />;
  if (state.data === null) {
    return (
      <View accessibilityLabel={t.wp_c3.loading} style={{ gap: spacing.md }}>
        <Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} />
      </View>
    );
  }
  return <>{children(state.data)}</>;
}

/** Touche compacte (≥ 44 pt) avec libellé accessible distinct du texte affiché. */
export function Key({ label, a11y, onPress, selected, wide, disabled }: { label: string; a11y?: string; onPress: () => void; selected?: boolean; wide?: boolean; disabled?: boolean }) {
  const { styles } = useStyles();
  return (
    <Pressable
      onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={({ pressed }) => [styles.key, wide && styles.keyWide, selected && styles.keySel, pressed && { opacity: 0.7 }, disabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.keyText, selected && styles.keyTextSel]}>{label}</Text>
    </Pressable>
  );
}

export const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  big: { color: colors.text, fontSize: 30, fontWeight: '800' },
  mono: { color: colors.text, fontSize: font.body, fontFamily: 'monospace', lineHeight: 22 },
  errText: { color: colors.danger, fontSize: font.small, fontWeight: '600' },
  banner: { backgroundColor: colors.warningSoft, borderColor: colors.warning, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  bannerText: { color: colors.text, fontSize: font.small, lineHeight: 20, fontWeight: '600' },
  key: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  keyWide: { paddingHorizontal: spacing.lg },
  keySel: { backgroundColor: colors.primary, borderColor: colors.primary },
  keyText: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  keyTextSel: { color: colors.onPrimary },
}));

export function Note({ text }: { text: string }) {
  const { styles } = useStyles();
  return <View style={styles.banner} accessibilityRole="text"><Text style={styles.bannerText}>{text}</Text></View>;
}
