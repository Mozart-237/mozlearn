import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, HeroCard, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadInsights, type Insights } from '../../features/ai/analytics';
import { allocateMinutes } from '../../features/ai/predict';
import { fill } from '../../features/ai/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  big: { color: colors.onHero, fontSize: 40, fontWeight: '900' },
  heroText: { color: colors.onHero, fontSize: font.small, lineHeight: 20, opacity: 0.92 },
  gap: { marginTop: spacing.lg },
}));

export default function AiInsights() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_e;
  const router = useRouter();
  const [data, setData] = useState<Insights | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    loadInsights(db, lang).then(setData).catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const header = <ScreenHeader title={c.insTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={150} radiusSize={20} style={{ marginBottom: 12 }} /><Skeleton height={80} radiusSize={16} /></Screen>);

  const r = data.readiness;
  const risk = { low: c.riskLow, medium: c.riskMedium, high: c.riskHigh, unknown: c.riskUnknown }[data.dropout.level];
  const plan = allocateMinutes(data.weakTopics.map((w) => ({ id: w.id, mastery: w.mastery })), 60);
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.insIntro}</Text>
      <View style={styles.gap}>
        {r.status === 'insufficient' ? (
          <StateView kind="empty" title={c.insIndex} body={fill(c.insNeeded, { n: r.answered, m: r.needed })} />
        ) : (
          <HeroCard>
            <Text style={styles.heroText}>{c.insIndex}</Text>
            <Text style={styles.big} accessibilityLabel={`${c.insIndex} ${r.index} %`}>{r.index} %</Text>
            <Text style={styles.heroText}>{fill(c.insRange, { lo: r.low, hi: r.high })}</Text>
          </HeroCard>
        )}
      </View>
      {r.status === 'ok' ? (
        <Card style={styles.gap}>
          <Text style={styles.title}>{c.insAcc} : {r.accuracy} %</Text>
          <ProgressBar value={r.accuracy / 100} style={{ marginTop: spacing.sm }} />
          <Text style={[styles.title, { marginTop: spacing.md }]}>{c.insReg} : {r.regularity} % · {fill(c.insDays, { n: data.activeDays, m: data.windowDays })}</Text>
          <ProgressBar value={r.regularity / 100} style={{ marginTop: spacing.sm }} />
          <Text style={styles.muted}>{fill(c.insFormula, { wa: r.weights.accuracy.toFixed(2), wr: r.weights.regularity.toFixed(2) })}</Text>
        </Card>
      ) : null}
      <Card style={styles.gap}>
        <Text style={styles.title}>{c.insDropout} : {risk}</Text>
        {data.dropout.daysSince !== null ? <Text style={styles.muted}>{fill(c.insSince, { n: data.dropout.daysSince })}</Text> : null}
      </Card>
      <View style={styles.gap}>
        <SectionTitle>{c.insWeak}</SectionTitle>
        {data.weakTopics.length === 0 ? <Text style={styles.muted}>{c.insNoWeak}</Text> : (
          <Card>
            <Text style={styles.muted}>{fill(c.insPlan, { m: 60 })}</Text>
            {data.weakTopics.map((w) => (
              <Text key={w.id} style={styles.title}>{w.name} — {Math.round(w.mastery * 100)} % · {plan.find((p) => p.id === w.id)?.minutes ?? 0} min</Text>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
