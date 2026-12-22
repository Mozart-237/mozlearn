import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { PURPOSES, currentState, listConsents, setConsent, type Purpose } from '../../features/impact/consents';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function ConsentsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const { data, failed, reload } = useAsync(() => listConsents(db!), [db]);
  const info: Record<Purpose, [string, string]> = { usage_analytics: [c.cnUsage, c.cnUsageDesc], aggregated_impact: [c.cnImpact, c.cnImpactDesc] };
  const header = <ScreenHeader title={c.cnTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.cnIntro}</Text>
      <View style={styles.gap}>
        {PURPOSES.map((p) => {
          const st = currentState(data, p);
          const granted = st === 'granted';
          return (
            <Card key={p} style={{ marginBottom: spacing.md }}>
              <Text style={styles.title}>{info[p][0]}</Text>
              <Text style={styles.muted}>{info[p][1]}</Text>
              <Pill label={st === 'granted' ? c.cnGranted : st === 'withdrawn' ? c.cnWithdrawn : c.cnNever} tone={granted ? 'success' : 'warning'} />
              <View style={styles.row}>
                <Button label={granted ? c.cnWithdraw : c.cnGrant} variant={granted ? 'secondary' : 'primary'} onPress={async () => { await setConsent(db!, p, !granted); reload(); }} />
              </View>
            </Card>
          );
        })}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.cnHistory}</SectionTitle>
        {data.length === 0 ? <Text style={styles.muted}>{c.cnEmpty}</Text> : data.map((r) => (
          <Text key={r.id} style={styles.muted}>{new Date(r.createdAt).toLocaleString()} · {info[r.purpose as Purpose]?.[0] ?? r.purpose} · {r.granted ? c.cnGranted : c.cnWithdrawn}</Text>
        ))}
      </View>
    </Screen>
  );
}
