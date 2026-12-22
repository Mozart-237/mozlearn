import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadProgress } from '../../features/written/repository';
import type { KindProgress } from '../../features/written/logic';
import { kindLabel } from '../../features/written/ui/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  gap: { marginTop: spacing.lg },
}));

export default function WrittenProgress() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d2;
  const router = useRouter();
  const [data, setData] = useState<{ written: KindProgress[]; oral: KindProgress[]; totalWords: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    loadProgress(db, lang).then(setData).catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const header = <ScreenHeader title={c.progressTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={90} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={90} radiusSize={16} /></Screen>);
  if (!data.written.length && !data.oral.length) return (<Screen>{header}<StateView kind="empty" title={t.states.emptyTitle} body={c.progEmpty} /></Screen>);

  const trend = (k: KindProgress) => (k.trend === 'up' ? c.trendUp : k.trend === 'down' ? c.trendDown : k.trend === 'flat' ? c.trendFlat : c.trendNone);
  const block = (title: string, list: KindProgress[], unit: string) => (
    <View style={styles.gap}>
      <SectionTitle>{title}</SectionTitle>
      {list.map((k) => (
        <Card key={k.kind} style={{ marginBottom: spacing.md }}>
          <Text style={styles.title}>{kindLabel(c, k.kind)}</Text>
          <Text style={styles.muted}>{k.count} {unit} · {k.graded} {c.progGraded}</Text>
          {k.average != null ? (<><Text style={styles.muted}>{c.progAvg} : {k.average} % · {trend(k)}</Text><ProgressBar value={k.average / 100} style={{ marginTop: spacing.sm }} /></>) : null}
        </Card>
      ))}
    </View>
  );
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.progNote}</Text>
      {data.written.length ? block(c.progWritten, data.written, c.statusSubmitted.toLowerCase()) : null}
      {data.oral.length ? block(c.progOral, data.oral, c.progCount) : null}
      <Text style={[styles.muted, styles.gap]}>{c.progWords} : {data.totalWords}</Text>
    </Screen>
  );
}
