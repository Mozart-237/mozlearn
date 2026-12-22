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
import { parsePartners } from '../../features/growth/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));
const partners = parsePartners(require('../../data/config/growth.example.json'));

export default function Partners() {
  const { styles } = useStyles();
  const { t } = useApp(); const c = t.wp_j2; const router = useRouter();
  const kind = { institution: c.pkInstitution, telecom: c.pkTelecom, education: c.pkEducation, ambassador: c.pkAmbassador, affiliate: c.pkAffiliate } as const;
  return (
    <Screen>
      <ScreenHeader title={c.pnTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.pnIntro}</Text>
      {partners.length === 0 ? <StateView kind="empty" title={c.pnEmpty} body={c.pnEmptyBody} /> : partners.map((p) => (
        <Card key={p.id}><Text style={styles.bold}>{p.name}</Text><View style={styles.row}><Pill label={kind[p.kind]} />{p.country ? <Pill label={p.country} /> : null}</View></Card>
      ))}
      <Card><Text style={styles.muted}>{c.pnTelecom}</Text></Card>
      <Card><Text style={styles.muted}>{c.pnAffil}</Text></Card>
    </Screen>
  );
}
