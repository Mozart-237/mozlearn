import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { ListItem } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({ muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.lg } }));

export default function SupportHome() {
  const { styles } = useStyles();
  const { t } = useApp(); const c = t.wp_j2; const router = useRouter();
  return (
    <Screen>
      <ScreenHeader title={c.sTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.sIntro}</Text>
      <ListItem index={0} title={c.sFaq} subtitle={c.sFaqSub} icon="help-circle-outline" tone="brand" onPress={() => router.push('/support/faq')} />
      <ListItem index={1} title={c.sTicket} subtitle={c.sTicketSub} icon="mail-outline" onPress={() => router.push('/support/ticket')} />
      <ListItem index={2} title={c.sDiag} subtitle={c.sDiagSub} icon="bug-outline" tone="warning" onPress={() => router.push('/support/diagnostic')} />
      <ListItem index={3} title={c.sStatus} subtitle={c.sStatusSub} icon="pulse-outline" tone="success" onPress={() => router.push('/support/status')} />
    </Screen>
  );
}
