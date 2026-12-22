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
import { L_SUBJECTS } from '../../features/lotl/logic';
import { subjectOverview } from '../../features/lotl/repository';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function SubjectsScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp(); const c = t.wp_l; const router = useRouter();
  const { data, failed, reload } = useAsync(() => subjectOverview(db, lang), [db, lang]);
  const names: Record<string, string> = { info: c.sInfo, law: c.sLaw, bio: c.sBio, psy: c.sPsy };
  return (
    <Screen>
      <ScreenHeader title={c.sTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.sIntro}</Text>
      {failed ? <StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={c.back} onAction={reload} /> : null}
      {!data && !failed ? <Skeleton height={120} /> : null}
      {data?.map((s) => (
        <Card key={s.id} style={styles.gap}>
          <Text style={styles.bold}>{names[s.id]}</Text>
          <View style={styles.row}><Pill label={c.toLoad} tone="warning" /><Pill label={c.unverified} tone="warning" /></View>
          <SectionTitle>{c.sProgram}</SectionTitle>
          {s.topics.length === 0 ? <Text style={styles.muted}>{c.sNoProgram}</Text> : s.topics.map((x, i) => <Text key={i} style={styles.body}>{'• ' + x}</Text>)}
          <SectionTitle>{c.sPacks}</SectionTitle>
          <Text style={styles.muted}>{s.packs > 0 ? `${s.packs} ${c.sPackCount}` : c.sNoPack}</Text>
          <Button label={c.sOpenPacks} variant="secondary" onPress={() => router.push('/packs' as never)} />
        </Card>
      ))}
      <Text style={[styles.muted, styles.gap]}>{c.noPdf}</Text>
    </Screen>
  );
}
