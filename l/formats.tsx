import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { formatsByAvail, type FormatAvail } from '../../features/lotl/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function FormatsScreen() {
  const { styles } = useStyles();
  const { t } = useApp(); const c = t.wp_l; const router = useRouter();
  const names: Record<string, string> = { lessons: c.fmLessons, sheets: c.fmSheets, cards: c.fmCards, annales: c.fmAnnales, corrections: c.fmCorrections, videoCorr: c.fmVideoCorr };
  const bodies: Record<string, string | undefined> = { annales: c.fmAnnalesBody, videoCorr: c.fmVideoCorrBody };
  const groups: { a: FormatAvail; title: string; tone: 'success' | 'warning' }[] = [
    { a: 'in_app', title: c.fInApp, tone: 'success' }, { a: 'pack', title: c.fPack, tone: 'warning' }, { a: 'pack_no_player', title: c.fNoPlayer, tone: 'warning' },
  ];
  return (
    <Screen>
      <ScreenHeader title={c.fTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.fIntro}</Text>
      {groups.map((g) => (
        <View key={g.a}>
          <SectionTitle>{g.title}</SectionTitle>
          {formatsByAvail(g.a).map((f) => (
            <Card key={f.id} onPress={f.route ? () => router.push(f.route as never) : undefined} accessibilityLabel={names[f.id]}>
              <Text style={styles.bold}>{names[f.id]}</Text>
              {bodies[f.id] ? <Text style={styles.muted}>{bodies[f.id]}</Text> : null}
              <View style={styles.row}><Pill label={c.toLoad} tone={g.tone} /></View>
            </Card>
          ))}
        </View>
      ))}
      <Text style={[styles.muted, styles.gap]}>{c.noPdf}</Text>
    </Screen>
  );
}
