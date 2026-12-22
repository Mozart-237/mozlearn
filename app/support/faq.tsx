import React, { useState } from 'react';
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
import { FAQ_IDS, searchFaq } from '../../features/support/logic';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function FaqScreen() {
  const { styles } = useStyles();
  const { t } = useApp(); const c = t.wp_j2; const router = useRouter();
  const [q, setQ] = useState(''); const [open, setOpen] = useState<string | null>(null);
  const items = FAQ_IDS.map((id) => ({ id, q: c[`fq${id.slice(1)}` as keyof typeof c] as string, a: c[`fa${id.slice(1)}` as keyof typeof c] as string }));
  const found = searchFaq(items, q);
  return (
    <Screen>
      <ScreenHeader title={c.fTitle} onBack={() => router.back()} backLabel={c.back} />
      <Input label={c.fSearch} value={q} onChangeText={setQ} icon="search-outline" autoCorrect={false} />
      {found.length === 0 ? <StateView kind="empty" title={c.fNone} body={c.fNoneBody} actionLabel={c.sTicket} onAction={() => router.push('/support/ticket')} /> : null}
      {found.map((i) => (
        <Card key={i.id} onPress={() => setOpen(open === i.id ? null : i.id)} accessibilityLabel={i.q}>
          <Text style={styles.bold}>{i.q}</Text>
          {open === i.id ? (<View><Text style={[styles.body, { marginTop: spacing.sm }]}>{i.a}</Text><View style={styles.row}><Pill label={c.fUnreviewed} tone="warning" /></View></View>) : null}
        </Card>
      ))}
      <SectionTitle>{c.fVideos}</SectionTitle>
      <Card><Text style={styles.muted}>{c.fVideosNone}</Text></Card>
    </Screen>
  );
}
