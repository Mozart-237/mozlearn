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
import { archiveCampaign, createCampaign, listCampaigns, requireUser } from '../../features/growth/repository';
import { fill } from '../../features/notify/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function Campaigns() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const c = t.wp_j2; const router = useRouter();
  const [name, setName] = useState(''); const [source, setSource] = useState(''); const [medium, setMedium] = useState(''); const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { u, list: await listCampaigns(db!, u) }; }, [db]);
  const header = <ScreenHeader title={c.cTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const create = async () => { const r = await createCampaign(db!, data.u, name, source, medium); if (!r.ok) { setMsg(c.cErr); return; } setName(''); setSource(''); setMedium(''); setMsg(''); reload(); };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.cIntro}</Text>
      <Card>
        <Input label={c.cName} value={name} onChangeText={setName} />
        <Input label={c.cSource} value={source} onChangeText={setSource} autoCapitalize="none" />
        <Input label={c.cMedium} value={medium} onChangeText={setMedium} autoCapitalize="none" />
        <Button label={c.cCreate} onPress={create} />
        {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      </Card>
      {data.list.length === 0 ? <StateView kind="empty" title={c.cEmpty} body={c.cEmptyBody} /> : null}
      {data.list.map((x) => (
        <Card key={x.id}>
          <Text style={styles.bold}>{x.name}</Text>
          <Text style={styles.muted}>{fill(c.cUtm, { u: `utm_source=${x.source}&utm_medium=${x.medium}&utm_campaign=${x.campaign}` })}</Text>
          <View style={styles.row}><Pill label={fill(c.cShares, { n: x.shares })} />
            <Button label={x.archived ? c.cRestore : c.cArchive} variant="ghost" onPress={async () => { await archiveCampaign(db!, data.u, x.id, !x.archived); reload(); }} /></View>
        </Card>
      ))}
    </Screen>
  );
}
