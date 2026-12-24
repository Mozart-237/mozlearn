import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, SectionTitle, Skeleton } from '../../components/ui/Display';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import { useSuccessHaptic } from '../../components/ui/haptics';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { useOnline } from '../../features/payments/hooks';
import { cancelPayment, getPayment, getPlanRow, isDemoMode, queueSize, refreshPayment, requireUser, startPayment, type Payment } from '../../features/payments/repository';
import { createPaymentTransport } from '../../features/payments/transport';
import { METHODS, OPERATORS, isPayable, priceText, type Method } from '../../features/payments/logic';
import { fill, kindLabel, methodLabel, startDeniedText, stateLabel } from '../../features/payments/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  sim: { color: colors.warning, fontSize: font.small, fontWeight: '700', marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
}));

export default function CheckoutScreen() {
  const { styles, colors } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_i;
  const router = useRouter();
  const online = useOnline();
  const { plan } = useLocalSearchParams<{ plan?: string }>();
  const transport = React.useMemo(() => createPaymentTransport(), []);
  const { data, failed, reload } = useAsync(async () => ({ plan: plan ? await getPlanRow(db!, plan) : null, demo: await isDemoMode(db!), queued: await queueSize(db!, await requireUser(db!)) }), [db, plan]);
  const [method, setMethod] = useState<Method>('mobile_money');
  const [operator, setOperator] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [third, setThird] = useState(false);
  const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const [pay, setPay] = useState<Payment | null>(null); useSuccessHaptic(pay?.state === 'confirmed'); const [busy, setBusy] = useState(false);
  const header = <ScreenHeader title={c.cTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  if (!data.plan) return (<Screen>{header}<StateView kind="empty" title={c.cNoPlan} /></Screen>);
  const p = data.plan;
  const blockedSim = transport.simulated && !data.demo;
  const submit = async () => {
    setBusy(true); setErr(''); setInfo('');
    try {
      const userId = await requireUser(db!);
      const r = await startPayment(db!, { userId, plan: p, method, operator, phone, payerKind: third ? 'third_party' : 'self', transport, online });
      if (!r.ok) setErr(startDeniedText(c, r.reason));
      else { setPay(r.payment); setInfo(r.duplicate ? c.cDuplicate : r.queued ? c.cQueued : c.cPendingMsg); }
    } catch { setErr(c.errBody); }
    setBusy(false);
  };
  const check = async () => {
    if (!pay) return; setBusy(true);
    await refreshPayment(db!, pay.id, transport);
    const fresh = await getPayment(db!, pay.id); setPay(fresh);
    setInfo(fresh?.state === 'confirmed' ? c.cDoneMsg : fresh?.state === 'failed' ? c.cFailMsg : c.cPendingMsg); setBusy(false);
  };
  const cancel = async () => { if (!pay) return; await cancelPayment(db!, pay.id, transport); setPay(await getPayment(db!, pay.id)); };
  return (
    <Screen>
      {header}
      <Card>
        <Text style={styles.muted}>{c.cPlan}</Text><Text style={styles.body}>{p.title} — {kindLabel(c, p.kind)}</Text>
        <Text style={styles.muted}>{c.cPrice}</Text><Text style={styles.body}>{priceText(p.priceAmount, p.priceCurrency, c.pNotComm)}</Text>
      </Card>
      {transport.simulated ? <Text style={styles.sim}>{c.cSim}</Text> : null}
      {blockedSim ? <Text style={styles.muted}>{c.cDemoOn}</Text> : null}
      {!isPayable(p) ? <Text style={styles.err}>{c.cNoPrice}</Text> : null}
      <SectionTitle>{c.cMethod}</SectionTitle>
      <View style={styles.row}>{METHODS.map((m) => <Chip key={m} label={methodLabel(c, m)} selected={method === m} onPress={() => setMethod(m)} />)}</View>
      {method === 'mobile_money' ? (
        <View style={styles.gap}>
          <SectionTitle>{c.cOperator}</SectionTitle>
          <View style={styles.row}>{OPERATORS.map((o) => <Chip key={o} label={o.toUpperCase()} selected={operator === o} onPress={() => setOperator(o)} />)}</View>
          <View style={styles.gap}><Input label={c.cPhone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" /></View>
          <Text style={styles.muted}>{c.cPhoneHint}</Text>
        </View>
      ) : null}
      <View style={styles.gap}>
        <SectionTitle>{c.cPayer}</SectionTitle>
        <View style={styles.row}><Chip label={c.cPayerSelf} selected={!third} onPress={() => setThird(false)} /><Chip label={c.cPayerThird} selected={third} onPress={() => setThird(true)} /></View>
      </View>
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      {err === c.cNeedConsent ? <Button label={c.cConsentLink} variant="ghost" onPress={() => router.push('/account')} /> : null}
      <View style={styles.gap}><Button label={c.cPay} loading={busy} disabled={!isPayable(p) || !!pay} onPress={submit} /></View>
      {pay ? (
        <Card>
          {pay.state === 'confirmed' ? <View style={{ alignItems: 'center', marginBottom: 8 }}><AnimatedSun size={110} target={7} color={colors.green} /></View> : null}
          <Text style={styles.body}>{stateLabel(c, pay.state)}{pay.simulated ? ` — ${c.hSimBadge}` : ''}</Text>
          {info ? <Text style={styles.muted} accessibilityLiveRegion="polite">{info}</Text> : null}
          {pay.state === 'created' || pay.state === 'pending' ? <Text style={styles.muted}>{c.cNoDouble}</Text> : null}
          {data.queued > 0 ? <Text style={styles.muted}>{fill(c.hQueue, { n: data.queued })}</Text> : null}
          <View style={styles.gap}><Button label={c.cCheck} variant="secondary" loading={busy} onPress={check} /></View>
          {pay.state === 'created' || pay.state === 'pending' ? <Button label={c.cCancel} variant="ghost" onPress={cancel} /> : null}
        </Card>
      ) : null}
      <Card><Text style={styles.body}>{c.cLegal}</Text><Text style={styles.muted}>{c.cLegalBody}</Text></Card>
    </Screen>
  );
}
