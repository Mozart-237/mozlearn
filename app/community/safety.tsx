import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { listBlocks, listModQueue, listReports, requireUser, resolveModItem, safetyState, unblockPseudonym } from '../../features/community/repository';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function SafetyScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    return { s: await safetyState(db!, u), blocks: await listBlocks(db!, u), reports: await listReports(db!, u), queue: await listModQueue(db!, u) };
  }, [db]);
  const header = <ScreenHeader title={c.sTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const act = async (id: string, a: 'release' | 'delete') => { await resolveModItem(db!, await requireUser(db!), id, a); reload(); };
  return (
    <Screen>
      {header}
      <Card><Text style={styles.body}>{data.s.minor ? c.sMinorTitle : c.sAdultBody}</Text>{data.s.minor ? <Text style={styles.muted}>{c.sMinorBody}</Text> : null}</Card>
      <View style={styles.row}><Pill label={c.sAi} tone="warning" icon="flask-outline" /></View>
      <Text style={styles.muted}>{c.sLimits}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.sQueue}</SectionTitle>
        <Text style={styles.muted}>{c.sQueueNote}</Text>
        {data.queue.length === 0 ? <Text style={styles.muted}>{c.sQueueEmpty}</Text> : data.queue.map((q) => (
          <Card key={q.id}><Text style={styles.body}>{q.body}</Text><View style={styles.row}><Button label={c.sRelease} onPress={() => act(q.id, 'release')} /><Button label={c.sDelete} variant="danger" onPress={() => act(q.id, 'delete')} /></View></Card>
        ))}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.sBlocks}</SectionTitle>
        {data.blocks.length === 0 ? <Text style={styles.muted}>{c.sNoBlocks}</Text> : data.blocks.map((b, i) => (
          <ListItem key={b.pseudonym} index={i} icon="ban-outline" title={b.pseudonym} right={<Button label={c.sUnblock} variant="ghost" onPress={async () => { await unblockPseudonym(db!, await requireUser(db!), b.pseudonym); reload(); }} />} />
        ))}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.sReports}</SectionTitle>
        {data.reports.length === 0 ? <Text style={styles.muted}>{c.sNoReports}</Text> : data.reports.map((r, i) => (
          <ListItem key={r.id} index={i} icon="flag-outline" title={r.reason} subtitle={r.status === 'sent' ? c.stSent : c.stQueued} />
        ))}
      </View>
      <View style={styles.gap}><Button label={c.sRules} variant="secondary" onPress={() => router.push('/community/profile')} /></View>
    </Screen>
  );
}
