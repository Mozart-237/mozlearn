import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Toggle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { formatRate, getTutor, listTutorMessages, requestBooking, requireUser, sendTutorMessage } from '../../features/tutoring/repository';
import { parseSlot } from '../../features/tutoring/slots';
import { tDeniedText } from '../../features/tutoring/labels';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function TutorScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g2;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, failed, reload } = useAsync(async () => ({ tutor: await getTutor(db!, id), msgs: await listTutorMessages(db!, await requireUser(db!), id) }), [db, id]);
  const [date, setDate] = useState(''); const [time, setTime] = useState(''); const [dur, setDur] = useState('60'); const [subject, setSubject] = useState(''); const [trial, setTrial] = useState(false);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const header = <ScreenHeader title={c.tTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const tu = data.tutor;
  if (!tu) return (<Screen>{header}<StateView kind="empty" title={c.tNotFound} /></Screen>);
  const book = async () => {
    const at = parseSlot(date, time);
    if (at === null) { setErr(c.errInvalid); return; }
    const r = await requestBooking(db!, await requireUser(db!), { tutorId: tu.id, subject: subject || tu.subjects[0] || '', startAt: at, durationMin: Number(dur), trial });
    if (!r.ok) { setErr(tDeniedText(t, r)); setInfo(''); return; }
    setErr(''); setInfo(c.tRequested); reload();
  };
  const send = async () => {
    const r = await sendTutorMessage(db!, await requireUser(db!), tu.id, msg);
    if (!r.ok) { setErr(tDeniedText(t, r)); setInfo(''); return; }
    setErr(''); setInfo(c.tMsgQueued); setMsg(''); reload();
  };
  return (
    <Screen>
      {header}
      <Card>
        <Text style={styles.body}>{tu.pseudonym}</Text>
        <View style={styles.row}>
          <Pill label={tu.verification === 'verified' ? c.dVerified : c.dUnverified} tone={tu.verification === 'verified' ? 'success' : 'warning'} />
        </View>
        <Text style={styles.muted}>{fill(c.dRate, { r: formatRate(tu) ?? c.nc })}</Text>
        <Text style={styles.muted}>{tu.ratingAvg != null && tu.ratingCount ? fill(c.dRating, { a: tu.ratingAvg, n: tu.ratingCount }) : c.dNoRating}</Text>
        {tu.bio ? <Text style={styles.body}>{tu.bio}</Text> : null}
        <Text style={styles.muted}>{c.tVerifyNote}</Text>
      </Card>
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      {info ? <Text style={styles.ok} accessibilityLiveRegion="polite">{info}</Text> : null}
      <View style={styles.gap}>
        <SectionTitle>{c.tBook}</SectionTitle>
        <Input label={c.tSubject} value={subject} onChangeText={setSubject} />
        <Input label={c.tDate} value={date} onChangeText={setDate} />
        <Input label={c.tTime} value={time} onChangeText={setTime} />
        <Input label={c.tDuration} value={dur} onChangeText={setDur} keyboardType="number-pad" />
        <Toggle value={trial} onChange={setTrial} label={c.tTrial} />
        <Button label={c.tRequest} onPress={book} disabled={!date.trim() || !time.trim()} />
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.tMessages}</SectionTitle>
        <Text style={styles.muted}>{c.tSafety}</Text>
        {data.msgs.length === 0 ? <Text style={styles.muted}>{c.tNoMessages}</Text> : data.msgs.map((m) => (
          <Card key={m.id}><Text style={styles.muted}>{m.status === 'sent' ? c.stSent : c.stQueued}</Text><Text style={styles.body}>{m.body}</Text></Card>
        ))}
        <Input label={c.tMsgField} value={msg} onChangeText={setMsg} multiline maxLength={1000} />
        <Button label={c.tSend} onPress={send} disabled={!msg.trim()} />
      </View>
    </Screen>
  );
}
