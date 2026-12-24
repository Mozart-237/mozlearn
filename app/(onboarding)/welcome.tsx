import { crumb } from '../../db/crumb';
import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, AppFooter } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, SectionTitle } from '../../components/ui/Display';
import Logo from '../../components/Logo';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import { PagesArc } from '../../components/brand/Sun';
import { useApp } from '../../state/AppContext';
import { LANGUAGES } from '../../i18n';
import { saveConsent } from '../../features/privacy/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function Welcome() {
  crumb('screen:welcome');
  const { styles } = useStyles();
  const { t, lang, db, setLang, restartNeeded } = useApp();
  const router = useRouter();

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <PagesArc width={220} height={50} />
        <AnimatedSun size={150} target={7} delayMs={300} />
      </View>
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

      <View style={styles.legal}>
        <Text style={styles.legalText}>
          {t.identity.acceptPrefix}{' '}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/account/legal', params: { doc: 'terms' } })}
          >
            {t.identity.termsShort}
          </Text>{' '}
          {t.identity.acceptAnd}{' '}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/account/legal', params: { doc: 'privacy' } })}
          >
            {t.identity.privacyShort}
          </Text>
          .
        </Text>
      </View>

      <Button
        label={t.onboarding.start}
        onPress={async () => {
          try {
            if (db) {
              await saveConsent(db, 'terms', true);
              await saveConsent(db, 'privacy', true);
            }
          } catch {
            // l'acceptation sera redemandée plus tard ; on ne bloque pas la personne
          }
          router.push('/country');
        }}
        fullWidth
        style={styles.cta}
      />
      <Button
        label={t.wp_a1.signinTitle}
        variant="secondary"
        onPress={() => router.push('/account/signin')}
        fullWidth
        style={styles.cta}
      />
      <AppFooter withInset={false} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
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
  cta: { marginTop: spacing.md },
  legal: { marginTop: spacing.xl },
  legalText: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  link: { color: colors.primary, textDecorationLine: 'underline' },
}));
