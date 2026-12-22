import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { listPayments, listReceipts, listRefunds, queueSize, reconcileAll, requestRefund, requireUser } from '../../features/payments/repository';
import { createBillingTransport, createPaymentTransport } from '../../features/payments/transport';
import { priceText } from '../../features/payments/logic';
import { dayText, fill, refundLabel, stateLabel } from '../../features/payments/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body },
  gap: { marginTop: spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
}));

export default function HistoryScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_i;
  const router = useRouter();
  const [msg, setMsg] = useState(''); const [reason, setReason] = useState(''); const [open, setOpen] = useState<string | null>(null);
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    return { u, pays: await listPayments(db!, u), receipts: await listReceipts(db!, u), refunds: await listRefunds(db!, u), queued: await queueSize(db!, u) };
  }, [db]);
  const header = <ScreenHeader title={c.hTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const reconcile = async () => {
    const r = await reconcileAll(db!, data.u, createPaymentTransport());
    setMsg(fill(c.hReconcileDone, { u: r.updated, s: r.sent, e: r.expired })); reload();
  };
  const refund = async (id: string) => {
    const r = await requestRefund(db!, id, reason, createBillingTransport());
    setMsg(r.sent ? c.hRefundSent : c.hRefundSaved); setOpen(null); setReason(''); reload();
  };
  return (
    <Screen>
      {header}
      <Button label={c.hReconcile} variant="secondary" icon="sync-outline" onPress={reconcile} />
      {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      {data.queued > 0 ? <Text style={styles.muted}>{fill(c.hQueue, { n: data.queued })}</Text> : null}
      {data.pays.length === 0 ? <StateView kind="empty" title={c.hEmpty} /> : null}
      <View style={styles.gap}>
        {data.pays.map((p) => {
          const rc = data.receipts.find((r) => r.paymentId === p.id);
          const rf = data.refunds.find((r) => r.payment_id === p.id);
          return (
            <Card key={p.id}>
              <View style={styles.row}>
                <Pill label={stateLabel(c, p.state)} tone={p.state === 'confirmed' ? 'success' : p.state === 'failed' || p.state === 'disputed' ? 'danger' : 'primary'} />
                {p.simulated ? <Pill label={c.hSimBadge} tone="warning" /> : null}
              </View>
              <Text style={styles.body}>{fill(c.hDate, { d: dayText(p.createdAt, lang) })}</Text>
              <Text style={styles.muted}>{fill(c.hAmount, { a: priceText(p.amount, p.currency, c.pNotComm) })}</Text>
              {p.state === 'confirmed' ? (
                <View style={styles.gap}>
                  <Text style={styles.body}>{c.hReceiptTitle}{rc?.number ? ` — ${fill(c.hReceiptNo, { n: rc.number })}` : ''}</Text>
                  <Text style={styles.muted}>{rc ? c.hReceiptForm : c.hReceiptNone}</Text>
                  <Text style={styles.muted}>{c.hInvoice}</Text>
                </View>
              ) : null}
              {rf ? <Text style={styles.muted}>{fill(c.hRefundState, { s: refundLabel(c, rf.state) })}</Text> : null}
              {p.state === 'confirmed' && !rf ? (
                open === p.id ? (
                  <View style={styles.gap}><Input label={c.hRefundReason} value={reason} onChangeText={setReason} /><Button label={c.hRefund} variant="secondary" onPress={() => refund(p.id)} /></View>
                ) : <View style={styles.gap}><Button label={c.hRefund} variant="ghost" onPress={() => setOpen(p.id)} /></View>
              ) : null}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
