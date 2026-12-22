import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { acceptInvite, childIsMinor, createInvite, listLinks, requireUser, revokeLink } from '../../features/guardian/repository';
import { formatCode } from '../../features/guardian/logic';
import { deniedText } from '../../features/guardian/labels';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginVertical: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function GuardianHome() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { u, links: await listLinks(db!, u), minor: await childIsMinor(db!, u, Date.now()) }; }, [db]);
  const [agree, setAgree] = useState(false); const [code, setCode] = useState(''); const [name, setName] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const header = <ScreenHeader title={c.gTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const invite = async () => {
    const r = await createInvite(db!, data.u, agree);
    if (!r.ok) { setErr(deniedText(t, r.reason)); setInfo(''); return; }
    setErr(''); setInfo(fill(c.gInviteCode, { c: formatCode(r.link.code) })); reload();
  };
  const enter = async () => {
    const r = await acceptInvite(db!, code, name);
    if (!r.ok) { setErr(deniedText(t, r.reason)); setInfo(''); return; }
    setErr(''); setInfo(c.gActive); setCode(''); setName(''); reload();
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.gIntro}</Text>
      <Text style={styles.muted}>{data.minor ? c.gMinorNote : c.gAdultNote}</Text>
      <View style={styles.gap}>
        {data.links.length === 0 ? <StateView kind="empty" title={c.gEmpty} /> : data.links.map((l) => (
          <Card key={l.id}>
            <Text style={styles.body}>{l.status === 'active' ? `${c.gActive} · ${l.guardian}` : `${c.gInvited} · ${formatCode(l.code)}`}</Text>
            {l.status === 'active' ? <Text style={styles.muted}>{l.guardianSource === 'server' ? c.gServer : c.gDeclared}</Text> : null}
            <View style={styles.row}>
              {l.status === 'active' ? <Button label={c.gShares} onPress={() => router.push(`/guardian/shares?link=${l.id}`)} /> : null}
              {l.status === 'active' ? <Button label={c.gTime} variant="ghost" onPress={() => router.push('/guardian/screen-time')} /> : null}
              <Button label={c.gRevoke} variant="ghost" onPress={async () => { const r = await revokeLink(db!, l.id, 'child'); if (!r.ok) setErr(deniedText(t, r.reason)); else setErr(''); reload(); }} />
            </View>
          </Card>
        ))}
      </View>
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      {info ? <Text style={styles.ok} accessibilityLiveRegion="polite">{info}</Text> : null}
      <View style={styles.gap}>
        <SectionTitle>{c.gInviteTitle}</SectionTitle>
        <Toggle value={agree} onChange={setAgree} label={c.gInviteAccept} />
        <Button label={c.gInviteCreate} onPress={invite} disabled={!agree} />
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.gEnterTitle}</SectionTitle>
        <Pill label={c.gDeclared} tone="warning" icon="flask-outline" />
        <Input label={c.gEnterCode} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={9} />
        <Input label={c.gEnterName} value={name} onChangeText={setName} maxLength={60} />
        <Text style={styles.muted}>{c.gEnterNote}</Text>
        <Button label={c.gEnterBtn} onPress={enter} disabled={!code.trim() || !name.trim()} />
      </View>
    </Screen>
  );
}
