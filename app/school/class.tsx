import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { addAssignment, archiveClass, cacheStats, classSummary, exportClassCsv, flushSchool, getClass, listAssignments, requireUser, type Assignment } from '../../features/school/repository';
import { createSchoolTransport } from '../../features/school/transport';
import { MIN_COHORT } from '../../features/school/logic';
import { deniedText, dateText } from '../../features/guardian/labels';
import { formatCode } from '../../features/guardian/logic';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
  csv: { color: colors.text, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, fontSize: font.small, minHeight: 80 },
}));
const KINDS: Assignment['kind'][] = ['lesson', 'exercise', 'test', 'other'];

export default function ClassScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const tr = React.useMemo(() => createSchoolTransport(), []);
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!); const k = id ? await getClass(db!, u, id) : null;
    if (!k) return { u, k: null, asg: [], sum: [] };
    return { u, k, asg: await listAssignments(db!, u, k.id), sum: await classSummary(db!, u, k.id, c.cdWhole) };
  }, [db, id, c.cdWhole]);
  const [title, setTitle] = useState(''); const [kind, setKind] = useState<Assignment['kind']>('exercise'); const [due, setDue] = useState('');
  const [err, setErr] = useState(''); const [csv, setCsv] = useState('');
  const header = <ScreenHeader title={data?.k?.name ?? c.scTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const k = data.k;
  if (!k) return (<Screen>{header}<StateView kind="empty" title={c.scEmpty} /></Screen>);
  const kindLabel = { lesson: c.kLesson, exercise: c.kExercise, test: c.kTest, other: c.kOther };
  const add = async () => {
    const dueAt = due.trim() ? Date.parse(`${due.trim()}T23:59:00Z`) : null;
    if (due.trim() && !Number.isFinite(dueAt)) { setErr(c.errInvalid); return; }
    const r = await addAssignment(db!, data.u, k.id, { title, kind, dueAt });
    if (!r.ok) { setErr(deniedText(t, r.reason)); return; }
    setErr(''); setTitle(''); setDue(''); await flushSchool(db!, data.u, tr); reload();
  };
  const refresh = async () => { const r = await tr.fetchAggregates(k.id); await cacheStats(db!, k.id, r.stats, r.simulated || tr.simulated); await flushSchool(db!, data.u, tr); reload(); };
  const doExport = async () => setCsv((await exportClassCsv(db!, data.u, k.id, [c.csvTitle, c.csvDue, c.csvMembers, c.csvDone, c.csvAvg])) ?? '');
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{fill(c.scCode, { c: formatCode(k.code) })} · {k.status === 'active' ? c.scActive : c.scQueued}</Text>
      {tr.simulated ? <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View> : null}
      <View style={styles.gap}>
        <SectionTitle>{c.cdAssign}</SectionTitle>
        {data.asg.length === 0 ? <StateView kind="empty" title={c.cdNone} /> : data.asg.map((a) => (
          <Card key={a.id}><Text style={styles.body}>{a.title}</Text><Text style={styles.muted}>{`${kindLabel[a.kind]}${a.dueAt ? ` · ${fill(c.cdDueOn, { d: dateText(a.dueAt).slice(0, 10) })}` : ''} · ${a.status === 'queued' ? c.cdPending : c.cdSent}`}</Text></Card>
        ))}
        <Input label={c.cdTitle} value={title} onChangeText={setTitle} maxLength={120} />
        <View style={styles.row}>{KINDS.map((x) => <Chip key={x} label={kindLabel[x]} selected={kind === x} onPress={() => setKind(x)} />)}</View>
        <Input label={c.cdDue} value={due} onChangeText={setDue} maxLength={10} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Button label={c.cdAdd} onPress={add} disabled={title.trim().length < 2} />
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.cdAgg}</SectionTitle>
        <Text style={styles.muted}>{fill(c.cdHidden, { n: MIN_COHORT })}</Text>
        {data.sum.map((r) => (
          <Card key={r.assignmentId || 'all'}>
            <Text style={styles.body}>{r.title}</Text>
            <Text style={styles.muted}>{r.view.hidden ? (r.view.reason === 'too_small' ? fill(c.cdHidden, { n: MIN_COHORT }) : c.cdNoData)
              : r.view.avgPercent === null ? fill(c.cdStatNoAvg, { m: r.view.memberCount, d: r.view.donePct }) : fill(c.cdStat, { m: r.view.memberCount, d: r.view.donePct, a: r.view.avgPercent })}</Text>
          </Card>
        ))}
        <View style={styles.row}><Button label={c.cdRefresh} variant="ghost" onPress={refresh} /><Button label={c.cdExport} onPress={doExport} /></View>
        <Text style={styles.muted}>{c.cdExportNote}</Text>
        {csv ? <TextInput style={styles.csv} value={csv} multiline editable={false} accessibilityLabel={c.cdExport} /> : null}
      </View>
      <View style={styles.gap}><Button label={c.cdArchive} variant="ghost" onPress={async () => { await archiveClass(db!, data.u, k.id); router.back(); }} /></View>
    </Screen>
  );
}
