import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Chip, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { CLASS_MODES, getClassMode, requireUser, setClassMode, type ClassMode } from '../../features/tutoring/repository';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function ClassroomScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g2;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => getClassMode(db!, await requireUser(db!)), [db]);
  const header = <ScreenHeader title={c.cTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const labels: Record<ClassMode, string> = { audio_only: c.cAudio, text_only: c.cText, video_low: c.cVideo };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.cIntro}</Text>
      <View style={styles.gap}><StateView kind="offline" title={c.cUnavailable} body={c.cUnavailableBody} /></View>
      <View style={styles.gap}>
        <SectionTitle>{c.cMode}</SectionTitle>
        <View style={styles.row}>{CLASS_MODES.map((m) => <Chip key={m} label={labels[m]} selected={data === m} onPress={async () => { await setClassMode(db!, await requireUser(db!), m); reload(); }} />)}</View>
        <Text style={styles.muted}>{c.cModeNote}</Text>
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.cReplays}</SectionTitle>
        <Text style={styles.muted}>{c.cNoReplays}</Text>
        <Text style={styles.muted}>{c.cReplaysNote}</Text>
      </View>
    </Screen>
  );
}
