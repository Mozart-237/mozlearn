import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, SectionTitle } from '../../components/ui/Display';
import Logo from '../../components/Logo';
import { useApp } from '../../state/AppContext';
import { LANGUAGES } from '../../i18n';
import { colors, font, spacing } from '../../theme/tokens';

export default function Welcome() {
  const { t, lang, setLang, restartNeeded } = useApp();
  const router = useRouter();

  return (
    <Screen>
      <Logo size={48} />
      <Text style={styles.title}>{t.onboarding.welcomeTitle}</Text>
      <Text style={styles.body}>{t.onboarding.welcomeBody}</Text>

      <SectionTitle>{t.onboarding.chooseLanguage}</SectionTitle>
      {LANGUAGES.map((item) => {
        const selected = item.code === lang;
        return (
          <ListItem
            key={item.code}
            title={item.label}
            subtitle={selected ? t.flow.selectedLanguage : undefined}
            icon={selected ? 'checkmark-circle' : 'language-outline'}
            onPress={() => {
              setLang(item.code).catch(() => undefined);
            }}
          />
        );
      })}

      {restartNeeded ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeTitle}>{t.flow.restartTitle}</Text>
          <Text style={styles.noticeBody}>{t.flow.restartBody}</Text>
        </Card>
      ) : null}

      <Button
        label={t.onboarding.start}
        onPress={() => router.push('/country')}
        fullWidth
        style={styles.cta}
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
  notice: { marginTop: spacing.md, borderColor: colors.warning },
  noticeTitle: { color: colors.warning, fontSize: font.body, fontWeight: '700' },
  noticeBody: { color: colors.muted, fontSize: font.small, marginTop: spacing.xs, lineHeight: 20 },
  cta: { marginTop: spacing.xl },
});
