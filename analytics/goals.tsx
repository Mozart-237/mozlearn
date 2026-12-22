import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { GOAL_METRICS, MIN_ANSWERS_FOR_ACCURACY, addMilestone, createGoal, goalRatio, goalValue, listGoals, setGoalCurrent, setGoalStatus, toggleMilestone, validateGoal, weekSnapshot, type GoalMetric } from '../../features/analytics/goals';
import { requireUser } from '../../features/analytics/repository';
import { track } from '../../features/analytics/events';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  err: { color: colors.danger, fontSize: font.small, marginTop: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export default function GoalsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => ({ goals: await listGoals(db!), week: await weekSnapshot(db!, await requireUser(db!)) }), [db]);
  const [title, setTitle] = useState(''); const [metric, setMetric] = useState<GoalMetric>('minutes_week');
  const [target, setTarget] = useState(''); const [due, setDue] = useState(''); const [err, setErr] = useState('');
  const [ms, setMs] = useState<Record<string, string>>({}); const [cur, setCur] = useState<Record<string, string>>({});
  const labels: Record<GoalMetric, string> = { minutes_week: c.gMetricMinutes, answers_week: c.gMetricAnswers, active_days_week: c.gMetricDays, accuracy_pct: c.gMetricAccuracy, custom: c.gMetricCustom };

  const create = async () => {
    if (!db) return;
    const n = Number(target.replace(',', '.'));
    const bad = validateGoal(title, n, due);
    if (bad) { setErr(bad === 'title' ? c.gInvTitle : bad === 'target' ? c.gInvTarget : c.gInvDue); return; }
    await createGoal(db, { title, metric, target: n, dueDate: due });
    void track(db, 'goal_created', { metric });
    setTitle(''); setTarget(''); setDue(''); setErr(''); reload();
  };
  const header = <ScreenHeader title={c.gTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);

  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.gIntro}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.gNew}</SectionTitle>
        <Input label={c.gName} value={title} onChangeText={setTitle} />
        <Text style={styles.muted}>{c.gMetric}</Text>
        <View style={styles.row}>{GOAL_METRICS.map((m) => <Chip key={m} label={labels[m]} selected={metric === m} onPress={() => setMetric(m)} />)}</View>
        <Input label={c.gTarget} value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        <Input label={c.gDue} value={due} onChangeText={setDue} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Button label={c.add} onPress={create} />
      </View>
      <View style={styles.gap}>
        {data.goals.length === 0 ? <StateView kind="empty" title={t.states.emptyTitle} body={c.gEmpty} /> : data.goals.map((g) => {
          const v = goalValue(g, data.week);
          const reached = v !== null && v >= g.target;
          return (
            <Card key={g.id} style={{ marginBottom: spacing.md }}>
              <Text style={styles.title}>{g.title}</Text>
              <Text style={styles.muted}>{labels[g.metric]}{g.dueDate ? ` · ${fill(c.gDue2, { d: g.dueDate })}` : ''}</Text>
              {v === null ? <Text style={styles.muted}>{fill(c.gNotMeasurable, { n: MIN_ANSWERS_FOR_ACCURACY })}</Text> : (
                <>
                  <Text style={styles.muted}>{fill(c.gProgress, { cur: v, target: g.target })}</Text>
                  <ProgressBar value={goalRatio(v, g.target)} style={{ marginVertical: spacing.xs }} />
                </>
              )}
              {reached || g.status === 'done' ? <Pill label={c.gAchieved} tone="success" /> : null}
              {g.metric === 'custom' ? (
                <Input label={c.gCurrent} value={cur[g.id] ?? String(g.current)} onChangeText={(x) => setCur({ ...cur, [g.id]: x })} keyboardType="decimal-pad" onBlur={async () => { const n = Number((cur[g.id] ?? '').replace(',', '.')); if (db && Number.isFinite(n)) { await setGoalCurrent(db, g.id, n); reload(); } }} />
              ) : null}
              <Text style={[styles.title, { marginTop: spacing.sm }]}>{c.gMilestones}</Text>
              {g.milestones.map((m) => (
                <Chip key={m.id} label={`${m.title}${m.dueDate ? ` (${m.dueDate})` : ''}`} icon={m.doneAt ? 'checkmark-circle' : 'ellipse-outline'} selected={!!m.doneAt} onPress={async () => { await toggleMilestone(db!, m.id, !m.doneAt); reload(); }} />
              ))}
              <Input label={c.gMilestoneName} value={ms[g.id] ?? ''} onChangeText={(x) => setMs({ ...ms, [g.id]: x })} />
              <View style={styles.row}>
                <Button label={c.gAddMilestone} variant="secondary" onPress={async () => { if ((ms[g.id] ?? '').trim().length < 2) return; await addMilestone(db!, g.id, ms[g.id], ''); setMs({ ...ms, [g.id]: '' }); reload(); }} />
                {g.status === 'active' ? <Button label={c.gDone} variant="secondary" onPress={async () => { await setGoalStatus(db!, g.id, 'done'); reload(); }} /> : null}
                <Button label={c.gArchive} variant="secondary" onPress={async () => { await setGoalStatus(db!, g.id, 'archived'); reload(); }} />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
