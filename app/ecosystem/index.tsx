import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { listListings, listPartners, refreshEcosystem } from '../../features/ecosystem/repository';
import { createEcosystemTransport } from '../../features/ecosystem/transport';
import { INTEGRATIONS } from '../../features/ecosystem/logic';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function EcosystemHome() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const tr = React.useMemo(() => createEcosystemTransport(), []);
  const { data, failed, reload } = useAsync(async () => ({ partners: await listPartners(db!), listings: await listListings(db!) }), [db]);
  const header = <ScreenHeader title={c.eTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const names: Record<string, string> = { whatsapp: c.eIntegWhatsapp, google_classroom: c.eIntegClassroom, lms: c.eIntegLms };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.eIntro}</Text>
      {tr.simulated ? <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View> : null}
      <View style={styles.gap}>
        <SectionTitle>{c.ePartners}</SectionTitle>
        {data.partners.length === 0 ? <StateView kind="empty" title={c.ePartnersEmpty} body={c.ePartnersBody} /> : data.partners.map((p) => (<Card key={p.id}><Text style={styles.body}>{p.name}</Text><Text style={styles.muted}>{p.kind}</Text></Card>))}
        <Button label={c.eRefresh} variant="ghost" onPress={async () => { await refreshEcosystem(db!, tr); reload(); }} />
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.eApi}</SectionTitle>
        <Text style={styles.muted}>{c.eApiBody}</Text>
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.eInteg}</SectionTitle>
        {INTEGRATIONS.map((i) => (<Card key={i.id}><Text style={styles.body}>{names[i.id]}</Text><Pill label={c.eUnavailable} tone="warning" /></Card>))}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.eMarket}</SectionTitle>
        <Text style={styles.muted}>{c.eMarketBody}</Text>
        {data.listings.length === 0 ? <StateView kind="empty" title={c.eMarketEmpty} /> : data.listings.map((l) => (
          <Card key={l.id}><Text style={styles.body}>{l.title}</Text><Text style={styles.muted}>{`${l.author} · ${l.price_amount != null && l.price_currency ? `${l.price_amount} ${l.price_currency}` : c.eNc}`}</Text></Card>
        ))}
      </View>
      <View style={styles.gap}>
        <ListItem title={c.eDev} icon="code-slash-outline" onPress={() => router.push('/ecosystem/developers')} />
        <ListItem title={c.ePacks} icon="cube-outline" onPress={() => router.push('/ecosystem/packs')} />
      </View>
    </Screen>
  );
}
