import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function TutoringHome() {
  const { styles } = useStyles();
  const { t } = useApp();
  const c = t.wp_g2;
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader title={c.hTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.hIntro}</Text>
      <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View>
      <View style={styles.gap}>
        <SectionTitle>{c.hTitle}</SectionTitle>
        <ListItem index={0} icon="school-outline" title={c.hTutors} onPress={() => router.push('/tutoring/tutors')} />
        <ListItem index={1} icon="calendar-outline" title={c.hBookings} onPress={() => router.push('/tutoring/bookings')} />
        <ListItem index={2} icon="videocam-outline" title={c.hClass} onPress={() => router.push('/tutoring/classroom')} />
        <ListItem index={3} icon="ribbon-outline" title={c.hMentor} onPress={() => router.push('/tutoring/mentorship')} />
      </View>
      <Text style={styles.muted}>{c.hPay}</Text>
      <Text style={styles.muted}>{c.hFiles}</Text>
    </Screen>
  );
}
