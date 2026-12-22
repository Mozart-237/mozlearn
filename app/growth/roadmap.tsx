import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { parseRoadmap } from '../../features/growth/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));
const roadmap = parseRoadmap(require('../../data/config/roadmap.json'));

export default function RoadmapScreen() {
  const { styles } = useStyles();
  const { t } = useApp(); const c = t.wp_j2; const router = useRouter();
  const pr = { P0: c.rmP0, P1: c.rmP1, P2: c.rmP2 } as const;
  return (
    <Screen>
      <ScreenHeader title={c.rmTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.rmIntro} {c.rmNote}</Text>
      {roadmap.phases.length === 0 ? <StateView kind="empty" title={c.rmEmpty} body={c.rmEmptyBody} /> : roadmap.phases.map((p) => (
        <Card key={p.id}>
          <Text style={styles.bold}>{p.title}</Text>
          <View style={styles.row}><Pill label={pr[p.priority]} tone={p.priority === 'P0' ? 'brand' : p.priority === 'P1' ? 'primary' : 'warning'} /></View>
          {p.items.map((i) => <Text key={i} style={styles.body}>{`• ${i}`}</Text>)}
        </Card>
      ))}
    </Screen>
  );
}
