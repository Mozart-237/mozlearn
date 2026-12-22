import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { createSupportTransport } from '../../features/support/transport';
import { parseContacts, type ServiceStatus } from '../../features/support/logic';
import { fill } from '../../features/notify/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));
const contacts = parseContacts(require('../../data/config/support_contacts.example.json'));

export default function StatusScreen() {
  const { styles } = useStyles();
  const { t } = useApp(); const c = t.wp_j2; const router = useRouter();
  const [st, setSt] = useState<ServiceStatus | null>(null); const [err, setErr] = useState(false); const [busy, setBusy] = useState(false);
  const check = async () => { setBusy(true); setErr(false); try { setSt(await createSupportTransport().fetchStatus()); } catch { setErr(true); } setBusy(false); };
  const stText = { unknown: c.stUnknown, ok: c.stOk, degraded: c.stDegraded, outage: c.stOutage } as const;
  const rows: [string, string | null][] = [[c.cEmail, contacts.email], [c.cPhone, contacts.phone], [c.cWhatsapp, contacts.whatsapp], [c.cHotline, contacts.hotline]];
  return (
    <Screen>
      <ScreenHeader title={c.stTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.stIntro}</Text>
      <Card>
        <View style={styles.row}><Pill label={st ? stText[st.state] : c.stUnknown} tone={st?.state === 'ok' ? 'success' : st?.state === 'outage' ? 'danger' : 'warning'} /></View>
        {st?.simulated ? <Text style={styles.muted}>{c.stSim}</Text> : null}
        {st?.message ? <Text style={styles.body}>{st.message}</Text> : null}
        {st?.updatedAt ? <Text style={styles.muted}>{fill(c.stUpdated, { d: new Date(st.updatedAt).toLocaleString() })}</Text> : null}
        {err ? <Text style={styles.muted}>{c.errBody}</Text> : null}
        <View style={styles.row}><Button label={c.stCheck} variant="secondary" loading={busy} onPress={check} /></View>
      </Card>
      <SectionTitle>{c.stContacts}</SectionTitle>
      {rows.map(([k, v]) => (<Card key={k}><Text style={styles.bold}>{k}</Text><Text style={styles.muted}>{v ?? c.notComm}</Text></Card>))}
      <Card><Text style={styles.bold}>{c.cAgents}</Text>{contacts.localAgents.length ? contacts.localAgents.map((a) => <Text key={a} style={styles.muted}>{a}</Text>) : <Text style={styles.muted}>{c.stAgentsNone}</Text>}</Card>
    </Screen>
  );
}
