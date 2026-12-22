import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { listDms, requireUser, sendDm } from '../../features/community/repository';
import { deniedText } from '../../features/community/labels';
import type { PeerKind } from '../../features/community/safety';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function MessagesScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => listDms(db!, await requireUser(db!)), [db]);
  const [peer, setPeer] = useState(''); const [kind, setKind] = useState<PeerKind>('unknown'); const [body, setBody] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const header = <ScreenHeader title={c.mTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const send = async () => {
    const r = await sendDm(db!, await requireUser(db!), peer, kind, body);
    if (!r.ok) { setErr(r.reason === 'invalid' ? c.mInvalid : deniedText(c, r)); setInfo(''); return; }
    setErr(''); setInfo(c.mQueuedOk); setBody(''); reload();
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.mIntro}</Text>
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      {data.length === 0 ? <StateView kind="empty" title={c.empty} /> : data.map((m) => (
        <Card key={m.id}><Text style={styles.muted}>{`${m.direction === 'out' ? c.mOut : m.peer} · ${m.status === 'sent' ? c.stSent : c.stQueued}`}</Text><Text style={styles.body}>{m.body}</Text></Card>
      ))}
      <View style={styles.gap}>
        <Input label={c.mPeer} value={peer} onChangeText={setPeer} autoCapitalize="none" maxLength={20} />
        <Text style={styles.muted}>{c.mPeerKind}</Text>
        <View style={styles.row}>{([['unknown', c.mUnknown], ['adult', c.mAdult], ['minor_peer', c.mMinorPeer]] as [PeerKind, string][]).map(([k, l]) => <Chip key={k} label={l} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        <Input label={c.mBody} value={body} onChangeText={setBody} multiline maxLength={1000} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        {info ? <Text style={styles.ok} accessibilityLiveRegion="polite">{info}</Text> : null}
        <Button label={c.mSend} onPress={send} disabled={!peer.trim() || !body.trim()} />
      </View>
    </Screen>
  );
}
