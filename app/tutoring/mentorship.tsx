import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { cancelMentorship, listMentorship, requestMentorship, requireUser } from '../../features/tutoring/repository';
import { tDeniedText } from '../../features/tutoring/labels';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function MentorshipScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g2;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => listMentorship(db!, await requireUser(db!)), [db]);
  const [role, setRole] = useState<'mentee' | 'mentor'>('mentee'); const [exam, setExam] = useState(''); const [subject, setSubject] = useState(''); const [note, setNote] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const header = <ScreenHeader title={c.mTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const send = async () => {
    const r = await requestMentorship(db!, await requireUser(db!), { role, exam, subject, note });
    if (!r.ok) { setErr(tDeniedText(t, r)); setInfo(''); return; }
    setErr(''); setInfo(c.mQueued); setExam(''); setSubject(''); setNote(''); reload();
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.mIntro}</Text>
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      <View style={styles.gap}>
        <SectionTitle>{c.mRole}</SectionTitle>
        <View style={styles.row}><Chip label={c.mMentee} selected={role === 'mentee'} onPress={() => setRole('mentee')} /><Chip label={c.mMentor} selected={role === 'mentor'} onPress={() => setRole('mentor')} /></View>
        {role === 'mentor' ? <Text style={styles.muted}>{c.mMentorNote}</Text> : null}
        <Input label={c.mExam} value={exam} onChangeText={setExam} maxLength={80} />
        <Input label={c.mSubject} value={subject} onChangeText={setSubject} maxLength={80} />
        <Input label={c.mNote} value={note} onChangeText={setNote} multiline maxLength={300} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        {info ? <Text style={styles.ok} accessibilityLiveRegion="polite">{info}</Text> : null}
        <Button label={c.mSend} onPress={send} disabled={!exam.trim()} />
      </View>
      <View style={styles.gap}>
        {data.length === 0 ? <StateView kind="empty" title={c.mEmpty} /> : data.map((m) => (
          <Card key={m.id}>
            <Text style={styles.body}>{`${m.role === 'mentor' ? c.mMentor : c.mMentee} · ${m.exam}`}</Text>
            <Text style={styles.muted}>{m.status === 'matched' ? fill(c.mMatched, { p: m.matched ?? '' }) : m.status === 'cancelled' ? c.mCancelled : c.mWaiting}</Text>
            {m.status === 'queued' ? <Button label={c.mCancel} variant="ghost" onPress={async () => { await cancelMentorship(db!, await requireUser(db!), m.id); reload(); }} /> : null}
          </Card>
        ))}
      </View>
    </Screen>
  );
}
