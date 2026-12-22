import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { useOnline } from '../../features/payments/hooks';
import { applyPromo, listPromos, referralState, requireUser } from '../../features/payments/repository';
import { createBillingTransport } from '../../features/payments/transport';
import { fill } from '../../features/payments/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body },
  msg: { color: colors.text, fontSize: font.small, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function PromoScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_i;
  const router = useRouter();
  const online = useOnline();
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    return { u, promos: await listPromos(db!, u), ref: await referralState(db!, u) };
  }, [db]);
  const header = <ScreenHeader title={c.prTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const apply = async () => {
    const r = await applyPromo(db!, data.u, code, createBillingTransport(), online);
    setMsg(r.ok ? c.prOk : r.reason === 'format' ? c.prInvalid : r.reason === 'rejected' ? c.prRejected : r.reason === 'simulation' ? c.prSim : c.prOffline);
    if (r.ok) setCode(''); reload();
  };
  const rs = data.ref.redeemedStatus;
  return (
    <Screen>
      {header}
      <SectionTitle>{c.prCode}</SectionTitle>
      <Input label={c.prCode} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
      <View style={styles.gap}><Button label={c.prApply} onPress={apply} /></View>
      {msg ? <Text style={styles.msg} accessibilityLiveRegion="polite">{msg}</Text> : null}
      {data.promos.length ? (<View style={styles.gap}><SectionTitle>{c.prHistory}</SectionTitle>
        {data.promos.map((p) => (<Card key={p.code}><Text style={styles.body}>{p.code}{p.label ? ` — ${p.label}` : ''}</Text>{p.trial ? <Pill label={c.prTrialTag} tone="brand" /> : null}</Card>))}</View>) : null}
      <Card><Text style={styles.body}>{c.prTrialTitle}</Text><Text style={styles.muted}>{c.prTrialBody}</Text></Card>
      <SectionTitle>{c.prRefTitle}</SectionTitle>
      <Card>
        {data.ref.code ? <Text style={styles.body}>{fill(c.prRefCode, { c: data.ref.code })}</Text> : null}
        <Text style={styles.muted}>{c.prRefBody}</Text>
        <Text style={styles.muted}>{rs ? fill(c.prRefStatus, { s: rs === 'confirmed' ? c.rsConfirmed : rs === 'rejected' ? c.rsRejected : c.rsPending }) : c.prRefNone}</Text>
      </Card>
      <Card><Text style={styles.body}>{c.prFamilyTitle}</Text><Text style={styles.muted}>{c.prFamilyBody}</Text></Card>
      <Card><Text style={styles.body}>{c.prSolidTitle}</Text><Text style={styles.muted}>{c.prSolidBody}</Text></Card>
    </Screen>
  );
}
