import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { addReview, cancelBooking, listBookings, listMyReviews, markCompleted, requireUser } from '../../features/tutoring/repository';
import { formatSlot } from '../../features/tutoring/slots';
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
}));

export default function BookingsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g2;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { b: await listBookings(db!, u), r: await listMyReviews(db!, u) }; }, [db]);
  const [reviewing, setReviewing] = useState<string | null>(null); const [rating, setRating] = useState(5); const [comment, setComment] = useState(''); const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const header = <ScreenHeader title={c.bTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const label = { requested: c.stRequested, confirmed: c.stConfirmed, cancelled: c.stCancelled, completed: c.stCompleted } as const;
  const review = async (bookingId: string) => {
    const r = await addReview(db!, await requireUser(db!), bookingId, rating, comment);
    if (!r.ok) { setErr(tDeniedText(t, r)); return; }
    setErr(''); setInfo(c.bReviewed); setReviewing(null); setComment(''); reload();
  };
  return (
    <Screen>
      {header}
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      <Text style={styles.muted}>{c.bDoneNote}</Text>
      {info ? <Text style={styles.ok}>{info}</Text> : null}
      {data.b.length === 0 ? <StateView kind="empty" title={c.bEmpty} /> : data.b.map((b) => {
        const mine = data.r.find((r) => r.tutor_id === b.tutorId && b.status === 'completed');
        return (
          <Card key={b.id}>
            <Text style={styles.body}>{`${b.tutor} · ${b.subject}`}</Text>
            <Text style={styles.muted}>{`${formatSlot(b.startAt)} · ${b.durationMin} min · ${label[b.status]}`}</Text>
            <View style={styles.row}>
              {b.status === 'requested' || b.status === 'confirmed' ? <Button label={c.bCancel} variant="ghost" onPress={async () => { await cancelBooking(db!, await requireUser(db!), b.id); reload(); }} /> : null}
              {b.status === 'confirmed' ? <Button label={c.bDone} variant="secondary" onPress={async () => { await markCompleted(db!, await requireUser(db!), b.id); reload(); }} /> : null}
              {b.status === 'completed' && !mine ? <Button label={c.bReview} onPress={() => setReviewing(b.id)} /> : null}
            </View>
            {mine ? <Text style={styles.muted}>{fill(c.bMine, { r: mine.rating })}</Text> : null}
            {reviewing === b.id ? (
              <View>
                <Text style={styles.muted}>{c.bRatingLabel}</Text>
                <View style={styles.row}>{[1, 2, 3, 4, 5].map((n) => <Chip key={n} label={String(n)} selected={rating === n} onPress={() => setRating(n)} />)}</View>
                <Input label={c.bComment} value={comment} onChangeText={setComment} multiline maxLength={500} />
                {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
                <Button label={c.bSendReview} onPress={() => review(b.id)} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
