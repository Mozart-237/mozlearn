import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { getEntitlementInfo, expireEntitlements } from '../../features/entitlements/api';
import { ensureExamplePlans, isDemoMode, listPlans, requireUser, setDemoMode, syncCatalog } from '../../features/payments/repository';
import { createPlanCatalogTransport } from '../../features/payments/transport';
import { expiryReminder, isPayable, priceText } from '../../features/payments/logic';
import { dayText, fill, kindLabel } from '../../features/payments/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  price: { color: colors.text, fontSize: font.body, marginTop: spacing.sm },
  warn: { color: colors.warning, fontSize: font.small, marginTop: spacing.sm },
  gap: { marginTop: spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
}));

export default function PaymentsHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_i;
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    await ensureExamplePlans(db!); await expireEntitlements(db!, u);
    return { info: await getEntitlementInfo(db!, u), plans: await listPlans(db!), demo: await isDemoMode(db!) };
  }, [db]);
  const header = <ScreenHeader title={c.pTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const { info, plans, demo } = data;
  const rem = expiryReminder(info.validUntil, Date.now());
  const onlyExamples = plans.every((p) => p.example);
  const refresh = async () => {
    const r = await syncCatalog(db!, createPlanCatalogTransport(), null);
    setMsg(r.ok && !r.simulated ? fill(c.pCatalogDone, { n: r.count }) : c.pCatalogSim); reload();
  };
  const access = info.plan === 'free' ? c.pFree : info.demo ? c.pDemoAccess : info.validUntil ? fill(c.pPremiumUntil, { d: dayText(info.validUntil, lang) }) : c.pPremiumOpen;
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.pIntro}</Text>
      <SectionTitle>{c.pAccess}</SectionTitle>
      <Card>
        <Text style={styles.title}>{access}</Text>
        {rem.level === 'soon' ? <Text style={styles.warn} accessibilityLiveRegion="polite">{fill(c.pExpiring, { n: rem.days })}</Text> : null}
        {rem.level === 'today' ? <Text style={styles.warn} accessibilityLiveRegion="polite">{c.pExpiresToday}</Text> : null}
      </Card>
      {onlyExamples ? <StateView kind="empty" title={c.pEmptyTitle} body={c.pEmptyBody} /> : null}
      <View style={styles.gap}>
        {plans.filter((p) => p.kind !== 'free').map((p) => (
          <Card key={p.id}>
            <View style={styles.row}>
              <Pill label={kindLabel(c, p.kind)} tone="brand" />
              {p.example ? <Pill label={c.pExample} tone="warning" /> : null}
            </View>
            <Text style={styles.title}>{p.title}</Text>
            <Text style={styles.price} accessibilityLabel={`${c.cPrice}: ${priceText(p.priceAmount, p.priceCurrency, c.pNotComm)}`}>{priceText(p.priceAmount, p.priceCurrency, c.pNotComm)}</Text>
            {p.examDate ? <Text style={styles.muted}>{fill(c.pExamUntil, { d: dayText(p.examDate, lang) })}</Text> : null}
            <View style={styles.gap}>
              <Button label={isPayable(p) ? c.pChoose : c.pNoPrice} disabled={!isPayable(p)} onPress={() => router.push({ pathname: '/payments/checkout', params: { plan: p.id } })} />
            </View>
          </Card>
        ))}
      </View>
      <View style={styles.gap}>
        <Button label={c.pRefresh} variant="secondary" onPress={refresh} />
        {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
        <View style={styles.gap}><Button label={c.pHistory} variant="ghost" icon="receipt-outline" onPress={() => router.push('/payments/history')} /></View>
        <Button label={c.pPromo} variant="ghost" icon="pricetag-outline" onPress={() => router.push('/payments/promo')} />
      </View>
      <Card><Toggle value={demo} onChange={async (v) => { await setDemoMode(db!, v); reload(); }} label={c.cDemoToggle} /><Text style={styles.muted}>{c.cDemoOn}</Text></Card>
    </Screen>
  );
}
