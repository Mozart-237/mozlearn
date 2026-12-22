import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { getBaseUrl, listCampaigns, localShareCount, logShare, requireUser } from '../../features/growth/repository';
import { referralState } from '../../features/payments/repository';
import { CHANNELS, buildShareUrl, buildUtm, shareMessage, type Channel } from '../../features/growth/logic';
import { fill } from '../../features/notify/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function GrowthHome() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const c = t.wp_j2; const router = useRouter();
  const [channel, setChannel] = useState<Channel>('whatsapp'); const [camp, setCamp] = useState<string | null>(null);
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    return { u, code: (await referralState(db!, u)).code, base: await getBaseUrl(db!), camps: (await listCampaigns(db!, u)).filter((x) => !x.archived), count: await localShareCount(db!, u) };
  }, [db]);
  const header = <ScreenHeader title={c.gTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const chLabel: Record<Channel, string> = { whatsapp: c.chWhatsapp, facebook: c.chFacebook, tiktok: c.chTiktok, sms: c.chSms, other: c.chOther };
  const sel = data.camps.find((x) => x.id === camp) ?? null;
  const utm = sel ? { source: sel.source, medium: sel.medium, campaign: sel.campaign } : buildUtm({ source: channel, campaign: 'referral' });
  const url = buildShareUrl(data.base, data.code, utm);
  const send = async (text: string) => {
    await logShare(db!, data.u, channel, camp, 'opened');
    try { const r = await Share.share({ message: text }); await logShare(db!, data.u, channel, camp, r.action === Share.dismissedAction ? 'dismissed' : 'shared'); } catch { /* partage impossible */ }
    reload();
  };
  const tips = [c.gTip1, c.gTip2, c.gTip3];
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.gIntro}</Text>
      <Card>
        <Text style={styles.muted}>{c.gCode}</Text>
        <Text style={styles.bold}>{data.code ?? c.gNoCode}</Text>
        <Text style={[styles.muted, { marginTop: spacing.md }]}>{c.gLink}</Text>
        <Text style={styles.body} selectable>{url ?? c.gNoLink}</Text>
      </Card>
      <SectionTitle>{c.gChannel}</SectionTitle>
      <View style={styles.row}>{CHANNELS.map((k) => <Chip key={k} label={chLabel[k]} selected={channel === k} onPress={() => setChannel(k)} />)}</View>
      {data.camps.length ? (<View><Text style={styles.muted}>{c.gCampaign}</Text><View style={styles.row}><Chip label={c.gNoCampaign} selected={camp === null} onPress={() => setCamp(null)} />{data.camps.map((x) => <Chip key={x.id} label={x.name} selected={camp === x.id} onPress={() => setCamp(x.id)} />)}</View></View>) : null}
      <View style={styles.gap}><Button label={c.gShare} icon="share-social-outline" onPress={() => send(shareMessage(c.gMsg, data.code, url, c.gCodeLine))} /></View>
      <Text style={styles.muted}>{fill(c.gCount, { n: data.count })}</Text>
      <Text style={styles.muted}>{c.gCountNote}</Text>
      <SectionTitle>{c.gTips}</SectionTitle>
      {tips.map((x) => (<Card key={x}><Text style={styles.body}>{x}</Text><View style={styles.row}><Button label={c.gTipShare} variant="ghost" onPress={() => send(`${x}\n${c.gMsg}`)} /></View></Card>))}
      <SectionTitle>{c.gCampaigns}</SectionTitle>
      <ListItem title={c.cTitle} icon="megaphone-outline" onPress={() => router.push('/growth/campaigns')} />
      <ListItem title={c.pnTitle} icon="business-outline" onPress={() => router.push('/growth/partners')} />
    </Screen>
  );
}
