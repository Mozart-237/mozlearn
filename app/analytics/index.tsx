import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadDashboard } from '../../features/analytics/repository';
import { accuracy, compareSelf, currentStreak, longestStreak } from '../../features/analytics/stats';
import { Constellation } from '../../components/brand/Constellation';
import { LineChart } from '../../features/analytics/charts';
import { useAsync } from '../../features/analytics/useAsync';
import { track } from '../../features/analytics/events';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  tile: { flexGrow: 1, flexBasis: '45%', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
  big: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  gap: { marginTop: spacing.lg },
}));

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export default function AnalyticsDashboard() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const [range, setRange] = useState(7);
  const { data, failed, reload } = useAsync(async () => { const d = await loadDashboard(db!, lang, range); void track(db!, 'screen_view', { screen: 'dashboard' }); return d; }, [db, lang, range]);
  const header = <ScreenHeader title={c.dTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={90} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={160} radiusSize={16} /></Screen>);

  const { cur, prev, daily, subjects, mocks, allActive } = data;
  const studyMin = Math.round(cur.studySec / 60); const prevMin = Math.round(prev.studySec / 60);
  const acc = accuracy(cur.correct, cur.answered); const prevAcc = accuracy(prev.correct, prev.answered);
  const self = (label: string, a: number | null, b: number | null, unit: string) => {
    const r = compareSelf(a, b);
    return r.delta === null ? fill(c.dNoPrev, { label }) : fill(c.dVsPrev, { label, delta: `${r.delta > 0 ? '+' : ''}${r.delta}${unit}`, prev: `${b}${unit}` });
  };
  const empty = cur.answered === 0 && studyMin === 0 && cur.activeDays.length === 0 && subjects.length === 0 && mocks.length === 0;
  const tiles: [string, string][] = [
    [c.dStudy, `${studyMin} ${c.unitMin}`], [c.dAnswers, String(cur.answered)], [c.dAccuracy, acc === null ? c.nc : `${acc} %`], [c.dDays, `${cur.activeDays.length} / ${range}`],
  ];
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.dIntro}</Text>
      <View style={styles.row}>
        <Chip label={c.dRange7} selected={range === 7} onPress={() => setRange(7)} />
        <Chip label={c.dRange28} selected={range === 28} onPress={() => setRange(28)} />
      </View>
      {empty ? <StateView kind="empty" title={t.states.emptyTitle} body={t.progress.noData} /> : (
        <>
          <View style={styles.row}>
            {tiles.map(([l, v]) => (<View key={l} style={styles.tile} accessible accessibilityLabel={`${l} : ${v}`}><Text style={styles.muted}>{l}</Text><Text style={styles.big}>{v}</Text></View>))}
          </View>
          <Text style={styles.muted}>{fill(c.dStreak, { n: currentStreak(allActive, Date.now()) })} · {fill(c.dBest, { n: longestStreak(allActive) })}</Text>
          <Text style={styles.muted}>{c.dMeasure}</Text>
          <View style={styles.gap}>
            <SectionTitle>{c.dSelf}</SectionTitle>
            <Text style={styles.muted}>{self(c.dStudy, studyMin, prevMin, ` ${c.unitMin}`)}</Text>
            <Text style={styles.muted}>{self(c.dAccuracy, acc, prevAcc, ' %')}</Text>
            <Text style={styles.muted}>{self(c.dDays, cur.activeDays.length, prev.activeDays.length, '')}</Text>
          </View>
          <Card style={styles.gap}><LineChart c={c} name={c.dChartStudy} values={daily.minutes} /></Card>
          <Card style={{ marginTop: spacing.md }}><LineChart c={c} name={c.dChartAcc} values={daily.accuracyPct} yMax={100} /></Card>
        </>
      )}
      {subjects.length > 0 ? (
        <Card style={styles.gap}>
          <Constellation onSelect={(id) => router.push({ pathname: '/content/subject', params: { id } })} stars={subjects.map((s) => ({ id: s.id, name: s.name, value: s.mastery ?? 0 }))} />
        </Card>
      ) : null}
      <View style={styles.gap}>
        <SectionTitle>{c.dBySubject}</SectionTitle>
        {subjects.length === 0 ? <Text style={styles.muted}>{c.dNoTopics}</Text> : subjects.map((s) => (
          <Card key={s.id} style={{ marginBottom: spacing.sm }}>
            <Text style={styles.title}>{s.name}</Text>
            <Text style={styles.muted}>{fill(c.dAttempts, { c: s.correct, n: s.attempts })} · {fill(c.dMastery, { p: Math.round((s.mastery ?? 0) * 100) })}</Text>
            <ProgressBar value={s.mastery ?? 0} style={{ marginVertical: spacing.xs }} />
            {s.topics.map((tp) => (<Text key={tp.id} style={styles.muted} accessibilityLabel={`${tp.name}, ${fill(c.dMastery, { p: Math.round(tp.mastery * 100) })}`}>{tp.name} : {fill(c.dMastery, { p: Math.round(tp.mastery * 100) })}</Text>))}
          </Card>
        ))}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.dMocks}</SectionTitle>
        {mocks.length === 0 ? <Text style={styles.muted}>{c.dMocksEmpty}</Text> : (<Card><LineChart c={c} name={c.dChartMocks} values={mocks.map((m) => m.average)} /><Text style={styles.muted}>{c.dMocksNote}</Text></Card>)}
      </View>
      <View style={styles.gap}>
        <ListItem title={c.dLinkGoals} icon="flag-outline" onPress={() => router.push('/analytics/goals')} />
        <ListItem title={c.dLinkReports} icon="document-text-outline" onPress={() => router.push('/analytics/reports')} />
        <ListItem title={c.dLinkExport} icon="download-outline" onPress={() => router.push('/analytics/export')} />
        <ListItem title={c.dLinkUsage} icon="analytics-outline" onPress={() => router.push('/analytics/usage')} />
      </View>
    </Screen>
  );
}
