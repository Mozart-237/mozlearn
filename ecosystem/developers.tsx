import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { addWebhook, listSso, listWebhooks, removeWebhook, requireUser, saveSso, setWebhookEnabled, type Sso } from '../../features/ecosystem/repository';
import { createEcosystemTransport } from '../../features/ecosystem/transport';
import { WEBHOOK_EVENTS } from '../../features/ecosystem/logic';
import { deniedText } from '../../features/guardian/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));
const PROTOS: Sso['protocol'][] = ['oidc', 'saml', 'lti'];

export default function DevelopersScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const tr = React.useMemo(() => createEcosystemTransport(), []);
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { u, hooks: await listWebhooks(db!, u), sso: await listSso(db!, u) }; }, [db]);
  const [url, setUrl] = useState(''); const [ev, setEv] = useState<string[]>([]); const [err, setErr] = useState('');
  const [proto, setProto] = useState<Sso['protocol']>('oidc'); const [issuer, setIssuer] = useState(''); const [client, setClient] = useState(''); const [serr, setSerr] = useState('');
  const header = <ScreenHeader title={c.wTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const evName: Record<string, string> = { 'progress.weekly': c.evWeekly, 'assignment.created': c.evAssignment, 'class.joined': c.evJoined, 'pack.imported': c.evPack };
  const protoName: Record<string, string> = { oidc: 'OpenID Connect', saml: 'SAML', lti: 'LTI' };
  const add = async () => { const r = await addWebhook(db!, data.u, url, ev); if (!r.ok) { setErr(deniedText(t, r.reason)); return; } setErr(''); setUrl(''); setEv([]); reload(); };
  const save = async () => { const r = await saveSso(db!, data.u, { protocol: proto, issuer, clientId: client }); if (!r.ok) { setSerr(deniedText(t, r.reason)); return; } setSerr(''); setIssuer(''); setClient(''); reload(); };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.wIntro}</Text>
      {tr.simulated ? <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View> : null}
      <View style={styles.gap}>
        {data.hooks.length === 0 ? <StateView kind="empty" title={c.wEmpty} /> : data.hooks.map((h) => (
          <Card key={h.id}>
            <Text style={styles.body}>{h.url}</Text>
            <Text style={styles.muted}>{h.events.map((e) => evName[e]).join(', ')}</Text>
            <View style={styles.row}>
              <Toggle value={h.enabled} label={c.wEnabled} onChange={async (v) => { await setWebhookEnabled(db!, data.u, h.id, v); reload(); }} />
              <Button label={c.wRemove} variant="ghost" onPress={async () => { await removeWebhook(db!, data.u, h.id); reload(); }} />
            </View>
          </Card>
        ))}
        <Input label={c.wUrl} value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" maxLength={300} />
        <View style={styles.row}>{WEBHOOK_EVENTS.map((e) => <Chip key={e} label={evName[e]} selected={ev.includes(e)} onPress={() => setEv(ev.includes(e) ? ev.filter((x) => x !== e) : [...ev, e])} />)}</View>
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Button label={c.wAdd} onPress={add} disabled={!url.trim()} />
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.ssoTitle}</SectionTitle>
        <Text style={styles.muted}>{c.ssoNote}</Text>
        {data.sso.map((s) => (<Card key={s.protocol}><Text style={styles.body}>{protoName[s.protocol]}</Text><Text style={styles.muted}>{`${s.issuer} · ${c.ssoDraft}`}</Text></Card>))}
        <View style={styles.row}>{PROTOS.map((p) => <Chip key={p} label={protoName[p]} selected={proto === p} onPress={() => setProto(p)} />)}</View>
        <Input label={c.ssoIssuer} value={issuer} onChangeText={setIssuer} autoCapitalize="none" keyboardType="url" maxLength={300} />
        <Input label={c.ssoClient} value={client} onChangeText={setClient} autoCapitalize="none" maxLength={120} />
        {serr ? <Text style={styles.err} accessibilityLiveRegion="polite">{serr}</Text> : null}
        <Button label={c.ssoSave} onPress={save} disabled={!issuer.trim()} />
      </View>
    </Screen>
  );
}
