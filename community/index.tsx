import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { getProfile, requireUser, safetyState } from '../../features/community/repository';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  gap: { marginTop: spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
}));

export default function CommunityHome() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db!); return { p: await getProfile(db!, u), s: await safetyState(db!, u) }; }, [db]);
  const header = <ScreenHeader title={c.cTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const ready = !!data.p && data.p.rulesAccepted;
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.cIntro}</Text>
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      {data.s.minor ? <View style={styles.row}><Pill label={c.cMinor} tone="success" icon="shield-checkmark-outline" /></View> : null}
      <View style={styles.gap}>
        {ready ? <Text style={styles.muted}>{fill(c.cYou, { p: data.p!.pseudonym })}</Text> : <ListItem title={c.cNeedPseudo} subtitle={c.cGoProfile} icon="person-circle-outline" tone="warning" onPress={() => router.push('/community/profile')} />}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.cTitle}</SectionTitle>
        <ListItem title={c.cGroups} icon="people-outline" onPress={() => router.push('/community/groups')} index={0} />
        <ListItem title={c.cForum} icon="chatbubbles-outline" onPress={() => router.push('/community/forum')} index={1} />
        <ListItem title={c.cMessages} icon="mail-outline" onPress={() => router.push('/community/messages')} index={2} />
        <ListItem title={c.cSafety} icon="shield-half-outline" tone="success" onPress={() => router.push('/community/safety')} index={3} />
        <ListItem title={c.pTitle} icon="person-circle-outline" onPress={() => router.push('/community/profile')} index={4} />
      </View>
      <Text style={styles.muted}>{c.cStudyRooms}</Text>
    </Screen>
  );
}
