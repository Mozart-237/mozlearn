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
import { useOnline } from '../../features/payments/hooks';
import { createTicket, deleteTicket, flushTickets, listTickets, requireUser } from '../../features/support/repository';
import { createSupportTransport } from '../../features/support/transport';
import { TICKET_CATEGORIES } from '../../features/support/logic';
import { fill } from '../../features/notify/logic';
import { Toggle } from '../../components/ui/Display';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function TicketScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const c = t.wp_j2; const router = useRouter(); const online = useOnline();
  const [cat, setCat] = useState('other'); const [subject, setSubject] = useState(''); const [body, setBody] = useState(''); const [attach, setAttach] = useState(false); const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { u, list: await listTickets(db!, u) }; }, [db]);
  const header = <ScreenHeader title={c.tkTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const catLabel: Record<string, string> = { account: c.catAccount, payment: c.catPayment, content: c.catContent, bug: c.catBug, other: c.catOther };
  const stLabel = { queued: c.tkStQueued, sent: c.tkStSent, failed: c.tkStFailed } as const;
  const submit = async () => {
    const r = await createTicket(db!, data.u, { category: cat, subject, body, attachLog: attach });
    if (!r.ok) { setMsg(r.reason === 'subject' ? c.tkErrSubject : r.reason === 'body' ? c.tkErrBody : c.tkErrCategory); return; }
    setSubject(''); setBody(''); setMsg(c.tkQueued); reload();
  };
  const flush = async () => {
    const r = await flushTickets(db!, data.u, createSupportTransport(), online);
    setMsg(!online ? c.tkOffline : r.simulated ? c.tkSim : fill(c.tkResult, { s: r.sent, p: r.pending })); reload();
  };
  const pending = data.list.filter((x) => x.status === 'queued').length;
  return (
    <Screen>
      {header}
      <SectionTitle>{c.tkNew}</SectionTitle>
      <Card>
        <Text style={styles.muted}>{c.tkCategory}</Text>
        <View style={styles.row}>{TICKET_CATEGORIES.map((k) => <Chip key={k} label={catLabel[k]} selected={cat === k} onPress={() => setCat(k)} />)}</View>
        <Input label={c.tkSubject} value={subject} onChangeText={setSubject} maxLength={120} />
        <Input label={c.tkBody} value={body} onChangeText={setBody} multiline maxLength={2000} />
        <Toggle label={c.tkAttach} value={attach} onChange={setAttach} />
        <View style={styles.gap}><Button label={c.tkSend} onPress={submit} /></View>
      </Card>
      {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      <SectionTitle>{c.tkList}</SectionTitle>
      {data.list.length === 0 ? <StateView kind="empty" title={c.tkEmpty} body={c.tkEmptyBody} /> : null}
      {pending ? <View style={styles.row}><Button label={c.tkFlush} variant="secondary" icon="send-outline" onPress={flush} /></View> : null}
      {data.list.map((x) => (
        <Card key={x.id}>
          <Text style={styles.bold}>{x.subject}</Text>
          <View style={styles.row}>
            <Pill label={stLabel[x.status]} tone={x.status === 'sent' ? 'success' : x.status === 'failed' ? 'danger' : 'warning'} />
            <Pill label={catLabel[x.category] ?? x.category} />
            {x.simulated ? <Pill label={c.tkSim.split(':')[0]} tone="warning" /> : null}
          </View>
          {x.status === 'queued' ? <Button label={c.tkDelete} variant="ghost" onPress={async () => { await deleteTicket(db!, data.u, x.id); reload(); }} /> : null}
        </Card>
      ))}
    </Screen>
  );
}
