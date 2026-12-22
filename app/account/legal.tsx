import React from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { Card } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { LEGAL_VERSION } from '../../features/privacy/consents';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

// Affiche les conditions d'utilisation (doc=terms) ou la politique de confidentialité (doc=privacy)
export default function LegalScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const isTerms = doc !== 'privacy';
  const sections = isTerms ? t.identity.termsSections : t.identity.privacySections;

  return (
    <Screen>
      <ScreenHeader
        title={isTerms ? t.identity.termsDocTitle : t.identity.privacyDocTitle}
        subtitle={`v ${LEGAL_VERSION}`}
        onBack={() => router.back()}
        backLabel={t.common.back}
      />
      <Card style={styles.draft}>
        <Text style={styles.draftText}>{t.identity.draftNotice}</Text>
      </Card>
      {sections.map((s) => (
        <Text key={s.h} style={styles.block}>
          <Text style={styles.h}>{s.h + '\n'}</Text>
          {s.p}
        </Text>
      ))}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  draft: { borderColor: colors.warning, marginBottom: spacing.lg },
  draftText: { color: colors.warning, fontSize: font.small },
  block: { color: colors.muted, fontSize: font.body, lineHeight: 23, marginBottom: spacing.lg },
  h: { color: colors.text, fontSize: font.subtitle, fontWeight: '700' },
}));
