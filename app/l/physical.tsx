import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { summarizePhys } from '../../features/lotl/logic';
import { addPhys, deletePhys, listPhys, requireUser } from '../../features/lotl/repository';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

const today = () => new Date().toISOString().slice(0, 10);

export default function PhysicalScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const c = t.wp_l; const router = useRouter();
  const { data, failed, reload } = useAsync(async () => listPhys(db, await requireUser(db)), [db]);
  const [f, setF] = useState({ testLabel: '', value: '', unit: '', note: '', doneOn: today(), better: 'higher' as 'higher' | 'lower' });
  const [err, setErr] = useState<string | null>(null);
  const add = async () => {
    const r = await addPhys(db, await requireUser(db), { testLabel: f.testLabel, value: Number(f.value.replace(',', '.')), unit: f.unit, better: f.better, doneOn: f.doneOn, note: f.note });
    if (!r.ok) { setErr({ test: c.phErrTest, value: c.phErrValue, unit: c.phErrUnit, date: c.phErrDate }[r.reason]); return; }
    setErr(null); setF({ ...f, value: '', note: '' }); reload();
  };
  const sums = data ? summarizePhys(data) : [];
  return (
    <Screen>
      <ScreenHeader title={c.phTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.phIntro}</Text>
      <Card><Text style={styles.body}>{c.phDisclaimer}</Text></Card>
      <Input label={c.phTest} value={f.testLabel} onChangeText={(v) => setF({ ...f, testLabel: v })} />
      <Input label={c.phValue} value={f.value} onChangeText={(v) => setF({ ...f, value: v })} keyboardType="decimal-pad" />
      <Input label={c.phUnit} value={f.unit} onChangeText={(v) => setF({ ...f, unit: v })} autoCapitalize="none" />
      <Text style={styles.muted}>{c.phBetter}</Text>
      <View style={styles.row}>
        <Chip label={c.phHigher} selected={f.better === 'higher'} onPress={() => setF({ ...f, better: 'higher' })} />
        <Chip label={c.phLower} selected={f.better === 'lower'} onPress={() => setF({ ...f, better: 'lower' })} />
      </View>
      <Input label={c.phDate} value={f.doneOn} onChangeText={(v) => setF({ ...f, doneOn: v })} keyboardType="numbers-and-punctuation" error={err ?? undefined} />
      <Input label={c.phNote} value={f.note} onChangeText={(v) => setF({ ...f, note: v })} />
      <Button label={c.phAdd} onPress={add} />
      {failed ? <StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={c.back} onAction={reload} /> : null}
      {!data && !failed ? <Skeleton height={80} /> : null}
      {data && data.length === 0 ? <StateView kind="empty" title={c.phEmpty} body={c.phEmptyBody} /> : null}
      {sums.length > 0 ? <SectionTitle>{c.phSummary}</SectionTitle> : null}
      {sums.map((s) => (
        <Card key={s.testLabel + s.unit}>
          <Text style={styles.bold}>{s.testLabel + ' (' + s.unit + ')'}</Text>
          <Text style={styles.body}>{c.phFirst + ' ' + s.first + ' · ' + c.phLast + ' ' + s.last + ' · ' + c.phBest + ' ' + s.best}</Text>
          <Text style={styles.muted}>{c.phChange + ' ' + (s.delta > 0 ? '+' : '') + Math.round(s.delta * 100) / 100 + ' · ' + s.count + ' ' + c.phCount}</Text>
        </Card>
      ))}
      {data && data.length > 0 ? <SectionTitle>{c.phHistory}</SectionTitle> : null}
      {data?.map((e) => (
        <Card key={e.id}>
          <Text style={styles.body}>{e.doneOn + ' · ' + e.testLabel + ' : ' + e.value + ' ' + e.unit}</Text>
          {e.note ? <Text style={styles.muted}>{e.note}</Text> : null}
          <Button label={c.phDelete} variant="secondary" onPress={async () => { await deletePhys(db, await requireUser(db), e.id); reload(); }} />
        </Card>
      ))}
    </Screen>
  );
}
