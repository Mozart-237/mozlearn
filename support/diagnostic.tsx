import React, { useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { getNetworkSample } from '../../features/offline/network';
import { clearLog, dbSizeBytes, recentLog, requireUser } from '../../features/support/repository';
import { bugReportText, diagnosticText, formatBytes } from '../../features/support/logic';
import { fill } from '../../features/notify/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function DiagnosticScreen() {
  const { styles } = useStyles();
  const { t, db, lang } = useApp(); const c = t.wp_j2; const router = useRouter();
  const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    let net: { online: boolean; type: string } | null = null;
    try { const n = await getNetworkSample(); net = { online: n.online, type: String(n.type) }; } catch { net = null; }
    const diag = { appVersion: Constants.expoConfig?.version ?? '?', platform: Platform.OS, osVersion: String(Platform.Version), online: net ? net.online : null, connection: net ? net.type : null, dbBytes: await dbSizeBytes(db!), lang };
    return { u, diag, log: await recentLog(db!, u, 50) };
  }, [db]);
  const header = <ScreenHeader title={c.dTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const d = data.diag;
  const report = bugReportText(diagnosticText(d, c.notComm), data.log, data.u);
  const share = async () => { try { await Share.share({ message: report }); } catch { /* partage annulé */ } };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.dIntro}</Text>
      <Card>
        <Text style={styles.body}>{`${c.dApp} : ${d.appVersion}`}</Text>
        <Text style={styles.body}>{`${c.dPlatform} : ${d.platform} ${d.osVersion}`}</Text>
        <Text style={styles.body}>{`${c.dNet} : ${d.online == null ? c.notComm : d.online ? c.dOnline : c.dOffline}${d.connection ? ` (${d.connection})` : ''}`}</Text>
        <Text style={styles.body}>{`${c.dDb} : ${formatBytes(d.dbBytes) ?? c.notComm}`}</Text>
        <View style={styles.row}><Button label={c.dRefresh} variant="secondary" icon="refresh-outline" onPress={reload} /></View>
      </Card>
      <SectionTitle>{c.dReport}</SectionTitle>
      <Card>
        <Text style={styles.muted}>{c.dReportIntro}</Text>
        <Text style={styles.body}>{data.log.length ? fill(c.dLogN, { n: data.log.length }) : c.dLogEmpty}</Text>
        <View style={styles.row}>
          <Button label={c.dShare} icon="share-outline" onPress={share} />
          <Button label={c.dCreate} variant="secondary" onPress={() => router.push('/support/ticket')} />
          {data.log.length ? <Button label={c.dClear} variant="ghost" onPress={async () => { await clearLog(db!, data.u); setMsg(c.dCleared); reload(); }} /> : null}
        </View>
        {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      </Card>
    </Screen>
  );
}
