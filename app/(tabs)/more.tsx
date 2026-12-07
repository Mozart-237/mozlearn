import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Chip, ListItem, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { LANGUAGES } from '../../i18n';
import { colors, font, spacing } from '../../theme/tokens';

export default function MoreTab() {
  const { t, lang, setLang, restartNeeded, resetOnboarding } = useApp();
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const soon = t.main.comingSoon;

  return (
    <Screen tabs>
      <ScreenHeader title={t.tabs.more} />

      <SectionTitle>{t.account.language}</SectionTitle>
      <View style={styles.wrap}>
        {LANGUAGES.map((item) => (
          <Chip
            key={item.code}
            label={item.label}
            selected={item.code === lang}
            onPress={() => {
              setLang(item.code).catch(() => undefined);
            }}
          />
        ))}
      </View>

      {restartNeeded ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeTitle}>{t.flow.restartTitle}</Text>
          <Text style={styles.noticeBody}>{t.flow.restartBody}</Text>
        </Card>
      ) : null}

      <View style={styles.gap} />
      <ListItem
        title={t.identity.profileTitle}
        icon="person-circle-outline"
        onPress={() => router.push('/account/profile')}
      />
      <ListItem
        title={t.identity.goalsTitle}
        icon="flag-outline"
        onPress={() => router.push('/account/goals')}
      />
      <ListItem
        title={t.identity.phoneRecoverTitle}
        icon="key-outline"
        onPress={() => router.push({ pathname: '/account/phone', params: { mode: 'recover' } })}
      />
      <ListItem
        title={t.identity.privacyTitle}
        icon="shield-checkmark-outline"
        onPress={() => router.push('/account/privacy')}
      />
      <ListItem
        title={t.account.terms}
        icon="document-text-outline"
        onPress={() => router.push({ pathname: '/account/legal', params: { doc: 'terms' } })}
      />
      <ListItem
        title={t.account.privacyPolicy}
        icon="lock-closed-outline"
        onPress={() => router.push({ pathname: '/account/legal', params: { doc: 'privacy' } })}
      />
      <View style={styles.gap} />
      <ListItem title={t.community.title} subtitle={soon} icon="people-outline" />
      <ListItem title={t.tutors.title} subtitle={soon} icon="school-outline" />
      <ListItem title={t.premium.title} subtitle={soon} icon="diamond-outline" />
      <ListItem title={t.account.help} subtitle={soon} icon="help-buoy-outline" />
      <ListItem
        title={t.account.about}
        subtitle={`${t.account.version} ${version}`}
        icon="information-circle-outline"
      />

      <Button
        label={t.account.tutorial}
        variant="secondary"
        fullWidth
        style={styles.cta}
        onPress={async () => {
          await resetOnboarding();
          router.replace('/welcome');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  notice: { marginTop: spacing.md, borderColor: colors.warning },
  noticeTitle: { color: colors.warning, fontSize: font.body, fontWeight: '700' },
  noticeBody: { color: colors.muted, fontSize: font.small, marginTop: spacing.xs, lineHeight: 20 },
  gap: { height: spacing.xl },
  cta: { marginTop: spacing.xl },
});
