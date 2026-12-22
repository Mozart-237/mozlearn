import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { deleteReport, generateReport, listReports, reportLines, type ReportPeriod } from '../../features/analytics/reports';
import { track } from '../../features/analytics/events';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  line: { color: colors.text, fontSize: font.small, lineHeight: 22, marginTop: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function ReportsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { data, failed, reload } = useAsync(() => listReports(db!), [db]);
  const gen = async (p: ReportPeriod) => { if (!db) return; setBusy(true); try { await generateReport(db, p); void track(db, 'report_generated', { period: p }); reload(); } finally { setBusy(false); } };
  const header = <ScreenHeader title={c.rTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.rIntro}</Text>
      <View style={styles.row}>
        <Button label={`${c.rGenerate} : ${c.rWeek}`} onPress={() => gen('week')} disabled={busy} />
        <Button label={`${c.rGenerate} : ${c.rMonth}`} variant="secondary" onPress={() => gen('month')} disabled={busy} />
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.rHistory}</SectionTitle>
        {data.length === 0 ? <StateView kind="empty" title={t.states.emptyTitle} body={c.rEmpty} /> : data.map((r) => {
          const lines = reportLines(c, r);
          const text = [r.period === 'week' ? c.rWeek : c.rMonth, ...lines, c.rFooter].join('\n');
          return (
            <Card key={r.id} style={{ marginBottom: spacing.md }} accessibilityLabel={text}>
              <Text style={styles.title}>{r.period === 'week' ? c.rWeek : c.rMonth}</Text>
              {lines.map((l, i) => <Text key={i} style={styles.line}>{l}</Text>)}
              <Text style={styles.muted}>{c.rFooter}</Text>
              <View style={styles.row}>
                <Button label={c.share} variant="secondary" onPress={() => { void Share.share({ message: text }).catch(() => undefined); }} />
                <Button label={c.rDelete} variant="secondary" onPress={async () => { await deleteReport(db!, r.id); reload(); }} />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
