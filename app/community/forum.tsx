import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Chip, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { listPosts, requireUser, submitPost, type PostKind } from '../../features/community/repository';
import { deniedText, fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function ForumScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { group } = useLocalSearchParams<{ group?: string }>();
  const [filter, setFilter] = useState<PostKind | 'all'>('all');
  const { data, failed, reload } = useAsync(async () => listPosts(db!, await requireUser(db!), { groupId: group ?? null, kind: filter }), [db, group, filter]);
  const [kind, setKind] = useState<PostKind>('post'); const [title, setTitle] = useState(''); const [body, setBody] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const header = <ScreenHeader title={c.fTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const send = async () => {
    const r = await submitPost(db!, await requireUser(db!), { kind, title, body, groupId: group ?? null });
    if (!r.ok) { setErr(deniedText(c, r)); setInfo(''); return; }
    setErr(''); setInfo(r.status === 'held' ? c.fHeldOk : c.fQueuedOk); setTitle(''); setBody(''); reload();
  };
  const status = (s: string) => (s === 'sent' ? c.stSent : c.stQueued);
  return (
    <Screen>
      {header}
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      <View style={styles.row}>
        {([['all', c.fAll], ['post', c.fPosts], ['question', c.fQuestions]] as [PostKind | 'all', string][]).map(([k, l]) => <Chip key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />)}
      </View>
      {data.length === 0 ? <StateView kind="empty" title={c.empty} /> : data.map((p, i) => (
        <ListItem key={p.id} index={i} icon={p.kind === 'question' ? 'help-circle-outline' : 'chatbubble-outline'} title={p.title || p.body.slice(0, 60)}
          subtitle={`${p.author} · ${fill(c.fReplies, { n: p.replies })} · ${status(p.status)}`} onPress={() => router.push({ pathname: '/community/thread', params: { id: p.id } })} />
      ))}
      <View style={styles.gap}>
        <SectionTitle>{kind === 'question' ? c.fAsk : c.fWrite}</SectionTitle>
        <View style={styles.row}><Chip label={c.fWrite} selected={kind === 'post'} onPress={() => setKind('post')} /><Chip label={c.fAsk} selected={kind === 'question'} onPress={() => setKind('question')} /></View>
        {kind === 'question' ? <Input label={c.fFieldTitle} value={title} onChangeText={setTitle} maxLength={120} /> : null}
        <Input label={c.fFieldBody} value={body} onChangeText={setBody} multiline maxLength={1000} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        {info ? <Text style={styles.ok} accessibilityLiveRegion="polite">{info}</Text> : null}
        <Button label={c.fSend} onPress={send} disabled={!body.trim()} />
        <Button label={c.pTitle} variant="ghost" onPress={() => router.push('/community/profile')} />
      </View>
    </Screen>
  );
}
