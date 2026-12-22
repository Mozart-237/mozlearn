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
import { FEE_STEPS, feeComplete } from '../../features/lotl/logic';
import { addFee, deleteFee, listFees, requireUser, toggleReceipt } from '../../features/lotl/repository';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function FeesScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const c = t.wp_l as Record<string, string>; const router = useRouter();
  const { data, failed, reload } = useAsync(async () => listFees(db, await requireUser(db)), [db]);
  const [f, setF] = useState({ examLabel: '', amountText: '', channel: '', reference: '', paidOn: '' });
  const [err, setErr] = useState<string | null>(null);
  const add = async () => {
    const r = await addFee(db, await requireUser(db), { ...f, paidOn: f.paidOn.trim() || undefined });
    if (!r.ok) { setErr(r.reason === 'exam' ? c.feErrExam : c.feErrDate); return; }
    setErr(null); setF({ examLabel: '', amountText: '', channel: '', reference: '', paidOn: '' }); reload();
  };
  return (
    <Screen>
      <ScreenHeader title={c.feTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.feIntro}</Text>
      {FEE_STEPS.map((s, i) => <Card key={s}><Text style={styles.body}>{(i + 1) + '. ' + c['feS' + (i + 1)]}</Text></Card>)}
      <SectionTitle>{c.feNotes}</SectionTitle>
      <Input label={c.feExam} value={f.examLabel} onChangeText={(v) => setF({ ...f, examLabel: v })} error={err ?? undefined} />
      <Input label={c.feAmount} value={f.amountText} onChangeText={(v) => setF({ ...f, amountText: v })} />
      <Input label={c.feChannel} value={f.channel} onChangeText={(v) => setF({ ...f, channel: v })} />
      <Input label={c.feRef} value={f.reference} onChangeText={(v) => setF({ ...f, reference: v })} autoCapitalize="characters" />
      <Input label={c.fePaidOn} value={f.paidOn} onChangeText={(v) => setF({ ...f, paidOn: v })} keyboardType="numbers-and-punctuation" />
      <Button label={c.feAdd} onPress={add} />
      {failed ? <StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={c.back} onAction={reload} /> : null}
      {!data && !failed ? <Skeleton height={80} /> : null}
      {data && data.length === 0 ? <StateView kind="empty" title={c.feEmpty} body={c.feEmptyBody} /> : null}
      {data?.map((r) => (
        <Card key={r.id}>
          <Text style={styles.bold}>{r.examLabel}</Text>
          {r.amountText ? <Text style={styles.body}>{c.feAmount + ' : ' + r.amountText}</Text> : null}
          {r.channel ? <Text style={styles.body}>{c.feChannel + ' : ' + r.channel}</Text> : null}
          {r.reference ? <Text style={styles.body}>{c.feRef + ' : ' + r.reference}</Text> : null}
          {r.paidOn ? <Text style={styles.body}>{c.fePaidOn.split(' (')[0] + ' : ' + r.paidOn}</Text> : null}
          <View style={styles.row}>
            <Pill label={feeComplete(r) ? c.feComplete : c.feIncomplete} tone={feeComplete(r) ? 'success' : 'warning'} />
            <Chip label={c.feReceipt} selected={r.receiptKept} onPress={async () => { await toggleReceipt(db, await requireUser(db), r.id); reload(); }} />
            <Button label={c.feDelete} variant="secondary" onPress={async () => { await deleteFee(db, await requireUser(db), r.id); reload(); }} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
