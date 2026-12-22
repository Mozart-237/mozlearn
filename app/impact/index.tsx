import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { buildTransparency, invLabel, loadIndicators, loadInventory } from '../../features/impact/repository';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  line: { color: colors.text, fontSize: font.small, lineHeight: 22, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs, gap: spacing.md },
  k: { color: colors.text, fontSize: font.small, flex: 1 },
  v: { color: colors.muted, fontSize: font.small, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export default function ImpactScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const [report, setReport] = useState<string[] | null>(null);
  const { data, failed, reload } = useAsync(async () => ({ ind: await loadIndicators(db!), inv: await loadInventory(db!) }), [db]);
  const header = <ScreenHeader title={c.iTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const rows: [string, string][] = [
    [c.iAnswers, String(data.ind.answers)], [c.iMocks, String(data.ind.mocks)], [c.iGoalsDone, String(data.ind.goalsDone)], [c.iReports, String(data.ind.reports)],
    [c.iSuccess, c.nc], [c.iCohort, c.nc], [c.iAudit, c.nc], [c.iDonor, c.nc],
  ];
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.iIntro}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.iIndicators}</SectionTitle>
        <Card>
          {rows.map(([k, v]) => (<View key={k} style={styles.kv} accessible accessibilityLabel={`${k} : ${v}`}><Text style={styles.k}>{k}</Text><Text style={styles.v}>{v}</Text></View>))}
          <Text style={styles.muted}>{c.iHonest}</Text>
        </Card>
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.iInventory}</SectionTitle>
        <Card>{data.inv.map((r) => <Text key={r.key} style={styles.line}>{fill(c.iInvLine, { label: invLabel(c, r.key), n: r.count })}</Text>)}</Card>
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.iAlgos}</SectionTitle>
        <Card><Text style={styles.line}>{c.iAlgo1}</Text><Text style={styles.line}>{c.iAlgo2}</Text><Text style={styles.line}>{c.iAlgo3}</Text></Card>
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.iTransparency}</SectionTitle>
        <View style={styles.row}><Button label={c.iGenerate} onPress={async () => setReport(await buildTransparency(db!, c))} /></View>
        {report ? (
          <Card>
            {report.map((l, i) => <Text key={i} style={styles.line}>{l}</Text>)}
            <View style={styles.row}><Button label={c.share} variant="secondary" onPress={() => { void Share.share({ message: report.join('\n') }).catch(() => undefined); }} /></View>
          </Card>
        ) : null}
      </View>
      <View style={styles.gap}>
        <ListItem title={c.iLinkDecisions} icon="journal-outline" onPress={() => router.push('/impact/decisions')} />
        <ListItem title={c.iLinkConsents} icon="checkmark-done-outline" onPress={() => router.push('/impact/consents')} />
      </View>
    </Screen>
  );
}
