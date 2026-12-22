import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { REPORT_REASONS, blockPseudonym, getPost, hidePost, listPosts, reportTarget, requireUser, submitPost, type ReportReason } from '../../features/community/repository';
import { deniedText, fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22, marginTop: spacing.sm },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function ThreadScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { post: await getPost(db!, u, id), replies: await listPosts(db!, u, { parentId: id }) }; }, [db, id]);
  const [reply, setReply] = useState(''); const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [reporting, setReporting] = useState(false);
  const header = <ScreenHeader title={c.tTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  if (!data.post) return (<Screen>{header}<StateView kind="empty" title={c.tNotFound} /></Screen>);
  const p = data.post;
  const reasons: Record<ReportReason, string> = { spam: c.rSpam, insult: c.rInsult, personal: c.rPersonal, scam: c.rScam, minor: c.rMinor, other: c.rOther };
  const send = async () => {
    const r = await submitPost(db!, await requireUser(db!), { kind: 'answer', body: reply, parentId: id, groupId: p.groupId });
    if (!r.ok) { setErr(deniedText(c, r)); return; }
    setErr(''); setInfo(r.status === 'held' ? c.fHeldOk : c.fQueuedOk); setReply(''); reload();
  };
  const report = async (reason: ReportReason) => {
    const r = await reportTarget(db!, await requireUser(db!), 'post', p.id, reason);
    if (!r.ok) { setErr(deniedText(c, r)); return; }
    setInfo(c.tReported); setReporting(false); router.back();
  };
  return (
    <Screen>
      {header}
      <Card>
        {p.title ? <Text style={styles.title}>{p.title}</Text> : null}
        <Text style={styles.muted}>{`${p.author} · ${p.status === 'sent' ? c.stSent : c.stQueued}`}</Text>
        <Text style={styles.body}>{p.body}</Text>
      </Card>
      {!p.mine ? (
        <View style={styles.row}>
          <Button label={c.tReport} variant="secondary" icon="flag-outline" onPress={() => setReporting(true)} />
          <Button label={c.tHide} variant="ghost" onPress={async () => { await hidePost(db!, await requireUser(db!), p.id); router.back(); }} />
          <Button label={fill(c.tBlock, { p: p.author })} variant="danger" onPress={async () => { await blockPseudonym(db!, await requireUser(db!), p.author); router.back(); }} />
        </View>
      ) : null}
      {reporting ? (<View><SectionTitle>{c.tReportTitle}</SectionTitle><View style={styles.row}>{REPORT_REASONS.map((r) => <Chip key={r} label={reasons[r]} onPress={() => report(r)} />)}</View></View>) : null}
      <View style={styles.gap}>
        <SectionTitle>{fill(c.fReplies, { n: data.replies.length })}</SectionTitle>
        {data.replies.length === 0 ? <Text style={styles.muted}>{c.tNoReplies}</Text> : data.replies.map((r) => (
          <Card key={r.id}><Text style={styles.muted}>{`${r.author} · ${r.status === 'sent' ? c.stSent : c.stQueued}`}</Text><Text style={styles.body}>{r.body}</Text></Card>
        ))}
      </View>
      <View style={styles.gap}>
        <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
        <Input label={c.tReplyField} value={reply} onChangeText={setReply} multiline maxLength={1000} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        {info ? <Text style={styles.ok} accessibilityLiveRegion="polite">{info}</Text> : null}
        <Button label={c.tReply} onPress={send} disabled={!reply.trim()} />
      </View>
    </Screen>
  );
}
