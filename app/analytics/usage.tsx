import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { clearQueue, flush, pickTransport, queueStats, recentEvents } from '../../features/analytics/events';
import { hasConsent, setConsent } from '../../features/impact/consents';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export default function UsageScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const transport = React.useMemo(() => pickTransport(), []);
  const modeText = transport.kind === 'mock' ? c.uModeSim : c.uModeHttp;
  const { data, failed, reload } = useAsync(async () => ({ on: await hasConsent(db!, 'usage_analytics'), q: await queueStats(db!), recent: await recentEvents(db!) }), [db]);
  const header = <ScreenHeader title={c.uTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const send = async () => {
    const r = await flush(db!, transport, lang);
    setMsg(r.status === 'failed' ? c.uFlushFailed : r.status === 'no_consent' ? c.uNoConsent : fill(c.uFlushed, { n: r.sent, mode: modeText }));
    reload();
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.uIntro}</Text>
      <Card style={styles.gap}>
        <Toggle label={c.uConsent} value={data.on} onChange={async (v) => { await setConsent(db!, 'usage_analytics', v); setMsg(''); reload(); }} />
        {!data.on ? <Text style={styles.muted}>{c.uNoConsent}</Text> : null}
        <Text style={styles.muted}>{c.uWhat}</Text>
        <Text style={styles.muted}>{c.uNever}</Text>
      </Card>
      <View style={styles.gap}>
        <Pill label={fill(c.uMode, { mode: modeText })} tone={transport.kind === 'mock' ? 'warning' : 'success'} />
        <Text style={styles.muted}>{fill(c.uQueue, { pending: data.q.pending, sent: data.q.sent })}</Text>
        <View style={styles.row}>
          <Button label={c.uFlush} onPress={send} disabled={!data.on} />
          <Button label={c.uClear} variant="secondary" onPress={async () => { await clearQueue(db!); setMsg(''); reload(); }} />
        </View>
        {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.uRecent}</SectionTitle>
        {data.recent.length === 0 ? <Text style={styles.muted}>{c.uEmpty}</Text> : data.recent.map((e) => (
          <Text key={e.id} style={styles.muted}>{new Date(e.createdAt).toLocaleString()} · {e.name} {e.props === '{}' ? '' : e.props}</Text>
        ))}
      </View>
    </Screen>
  );
}
