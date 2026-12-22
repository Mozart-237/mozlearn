import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { ListItem, Pill, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { cacheTutors, formatRate, listTutors } from '../../features/tutoring/repository';
import { createTutoringTransport } from '../../features/tutoring/transport';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles(() => ({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm } }));

export default function TutorsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g2;
  const router = useRouter();
  const [subject, setSubject] = useState('');
  const { data, failed, reload } = useAsync(async () => listTutors(db!, subject), [db, subject]);
  const header = <ScreenHeader title={c.dTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const refresh = async () => {
    try { const tr = createTutoringTransport(); const r = await tr.fetchTutors(subject); await cacheTutors(db!, r.tutors, r.simulated || tr.simulated); } catch { /* hors ligne : on garde le cache */ }
    reload();
  };
  return (
    <Screen>
      {header}
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      <Input label={c.dFilter} value={subject} onChangeText={setSubject} />
      <Button label={c.dRefresh} variant="secondary" icon="refresh-outline" onPress={refresh} />
      {data.length === 0 ? <StateView kind="empty" title={c.dEmpty} body={c.dEmptyBody} /> : data.map((x, i) => (
        <ListItem key={x.id} index={i} icon="person-circle-outline" tone={x.verification === 'verified' ? 'success' : 'primary'} title={x.pseudonym}
          subtitle={`${x.verification === 'verified' ? c.dVerified : c.dUnverified} · ${x.subjects.join(', ')} · ${fill(c.dRate, { r: formatRate(x) ?? c.nc })}`}
          onPress={() => router.push({ pathname: '/tutoring/tutor', params: { id: x.id } })} />
      ))}
    </Screen>
  );
}
