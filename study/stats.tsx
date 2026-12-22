import React, { useCallback, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listAnnaleIndex, loadAnnaleStats, type AnnaleItem, type AnnaleStats } from '../../features/study/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function StatsScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_c1 as unknown as Record<string, string>;
  const router = useRouter();
  const [stats, setStats] = useState<AnnaleStats | null>(null);
  const [index, setIndex] = useState<AnnaleItem[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      setStats(await loadAnnaleStats(db));
      setIndex(await listAnnaleIndex(db, lang));
    } catch {
      setFailed(true);
      setStats({ stats: [], papers: 0, example: false, questionsByChapter: {} });
    }
  }, [db, lang]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const top = stats?.stats[0]?.share ?? 1;
  return (
    <Screen>
      <ScreenHeader title={c.statsTitle} subtitle={c.statsIntro} onBack={() => router.back()} backLabel={t.common.back} />
      {stats === null ? [0, 1, 2].map((i) => <Skeleton key={i} height={56} radiusSize={14} style={{ marginBottom: 10 }} />) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      ) : stats.stats.length === 0 ? (
        <StateView kind="empty" title={c.statsNone} body={c.statsNoneBody} />
      ) : (
        <View>
          {stats.example ? <Card style={styles.warn}><Text style={styles.warnText}>{c.statsExampleNote}</Text></Card> : null}
          <Text style={styles.meta}>{`${stats.papers} ${c.statsPapers}`}{stats.papers < 5 ? ` · ${c.statsSample}` : ''}</Text>
          {stats.stats.map((s) => {
            const n = stats.questionsByChapter[s.chapter] ?? 0;
            return (
              <Card key={s.chapter} style={styles.row} accessibilityLabel={`${c[`ch_${s.chapter}`] ?? s.chapter} ${Math.round(s.share * 100)}%`}>
                <View style={styles.rowHead}>
                  <Text style={styles.name}>{c[`ch_${s.chapter}`] ?? s.chapter}</Text>
                  <Text style={styles.pct}>{`${Math.round(s.share * 100)}%`}</Text>
                </View>
                <ProgressBar value={s.share / top} />
                {n > 0 ? <View style={styles.rowFoot}><Pill label={`${n} ${c.statsQuestions}`} tone="warning" /><Button label={c.statsTrain} variant="ghost" onPress={() => router.push({ pathname: '/study/qcm', params: { chapter: s.chapter } })} /></View> : null}
              </Card>
            );
          })}
          {index.length > 0 ? <SectionTitle>{c.statsIndex}</SectionTitle> : null}
          {index.map((a, i) => (
            <ListItem key={a.id} index={i} title={a.title} subtitle={`${a.examCode} · ${a.year}${a.pdfUrl ? ` · ${c.statsPdf}` : ''}`} icon="document-attach-outline"
              onPress={a.pdfUrl ? () => { Linking.openURL(a.pdfUrl!).catch(() => undefined); } : undefined} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  warn: { borderColor: colors.warning, marginBottom: spacing.md },
  warnText: { color: colors.warning, fontSize: font.small, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: font.small, marginBottom: spacing.md },
  row: { marginBottom: spacing.sm },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
  name: { color: colors.text, fontSize: font.body, fontWeight: '800', flex: 1 },
  pct: { color: colors.primary, fontSize: font.body, fontWeight: '900' },
  rowFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
}));
