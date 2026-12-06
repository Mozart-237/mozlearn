import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../components/ui/Layout';
import Button from '../components/ui/Button';
import Logo from '../components/Logo';
import { useApp } from '../state/AppContext';
import { loadDisplayName } from '../features/onboarding/repository';
import { colors, font, spacing } from '../theme/tokens';

export default function Home() {
  const { t, db, resetOnboarding } = useApp();
  const router = useRouter();
  const [name, setName] = useState('');

  useEffect(() => {
    if (!db) return;
    let off = false;
    loadDisplayName(db)
      .then((value) => {
        if (!off) setName(value);
      })
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [db]);

  return (
    <Screen>
      <Logo size={44} />
      <Text style={styles.title}>
        {t.home.greeting}
        {name ? `, ${name}` : ''}
      </Text>
      <Text style={styles.body}>{t.flow.homePlaceholder}</Text>
      <Button
        label={t.account.tutorial}
        variant="ghost"
        onPress={async () => {
          await resetOnboarding();
          router.replace('/welcome');
        }}
        style={styles.action}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.text,
    fontSize: font.headline,
    fontWeight: '800',
    marginTop: spacing.xl,
  },
  body: { color: colors.muted, fontSize: font.body, marginTop: spacing.md, lineHeight: 22 },
  action: { marginTop: spacing.xl, alignSelf: 'flex-start' },
});
