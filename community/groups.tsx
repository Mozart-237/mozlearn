import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Chip, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { joinGroup, leaveGroup, listGroups, requireUser, type GroupKind } from '../../features/community/repository';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function GroupsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => listGroups(db!, await requireUser(db!)), [db]);
  const [kind, setKind] = useState<GroupKind>('exam'); const [name, setName] = useState(''); const [err, setErr] = useState('');
  const kinds: [GroupKind, string][] = [['exam', c.gExam], ['city', c.gCity], ['university', c.gUniv]];
  const header = <ScreenHeader title={c.gTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const join = async () => {
    const r = await joinGroup(db!, await requireUser(db!), kind, name);
    if (!r.ok) { setErr(r.reason === 'invalid' ? c.gErrInvalid : r.reason === 'content' ? c.gErrContent : c.gErrExists); return; }
    setErr(''); setName(''); reload();
  };
  const label = (k: GroupKind) => kinds.find((x) => x[0] === k)![1];
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.gIntro}</Text>
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      <View style={styles.row}>{kinds.map(([k, l]) => <Chip key={k} label={l} selected={kind === k} onPress={() => setKind(k)} />)}</View>
      <Input label={c.gName} value={name} onChangeText={setName} maxLength={60} />
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      <Button label={c.gJoin} onPress={join} disabled={!name.trim()} />
      <View style={styles.gap}>
        <SectionTitle>{c.gTitle}</SectionTitle>
        {data.length === 0 ? <StateView kind="empty" title={c.gEmpty} /> : data.map((g, i) => (
          <ListItem key={g.id} index={i} icon="people-outline" title={g.name} subtitle={`${label(g.kind)} · ${g.syncState === 'sent' ? c.stSent : c.stQueued}`}
            onPress={() => router.push({ pathname: '/community/forum', params: { group: g.id } })}
            right={<Button label={c.gLeave} variant="ghost" onPress={async () => { await leaveGroup(db!, await requireUser(db!), g.id); reload(); }} />} />
        ))}
      </View>
    </Screen>
  );
}
