import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppFooter, Screen, ScreenHeader, ThemeToggle } from '../../components/ui/Layout';
import { ActionGrid, CardGrid, SectionRow, type TileItem } from '../../components/ui/Tiles';
import { entriesOfGroup, GROUP_STYLE, nonEmptyGroups } from '../../features/hub/categories';
import Button from '../../components/ui/Button';
import { Card, Chip, ListItem, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadHome, type HomeData } from '../../features/home/repository';
import { SunMark } from '../../components/brand/Sun';
import { CountUp, FadeIn } from '../../components/ui/Motion';
import { HeroCard } from '../../components/ui/Display';
import { LANGUAGES } from '../../i18n';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function ProfileTab() {
  const { styles } = useStyles();
  const { t, lang, setLang, restartNeeded, resetOnboarding, db } = useApp();
  const router = useRouter();
  const { colors } = useStyles();
  const [data, setData] = useState<HomeData | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!db) return;
      loadHome(db, lang).then(setData).catch(() => setData(null));
    }, [db, lang]),
  );
  const streak = data?.streak ?? 0;
  const tasks = (data?.tasks ?? []).filter((x) => x.kind !== 'rest');
  const done = tasks.filter((x) => x.done).length;
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const accountItems: TileItem[] = [
    { key: 'ap', label: t.appearance.openAppearance, icon: 'color-palette', tone: 'brand', onPress: () => router.push('/account/appearance') },
    { key: 'pr', label: t.identity.profileTitle, icon: 'person-circle', tone: 'primary', onPress: () => router.push('/account/profile') },
    { key: 'go', label: t.identity.goalsTitle, icon: 'flag', tone: 'success', onPress: () => router.push('/account/goals') },
    { key: 'pv', label: t.identity.privacyTitle, icon: 'shield-checkmark', tone: 'warning', onPress: () => router.push('/account/privacy') },
    ...entriesOfGroup('a1').slice(0, 4).map((e) => ({
      key: e.id,
      label: e.title(t),
      icon: e.icon,
      tone: e.tone ?? ('primary' as const),
      onPress: () => router.push(e.route as never),
    })),
  ];
  const groupItems: TileItem[] = nonEmptyGroups().map((g) => ({
    key: g,
    label: t.hubGroups[g] ?? g,
    sub: `${entriesOfGroup(g).length} ${t.hubUi.functions}`,
    icon: GROUP_STYLE[g]?.icon ?? 'apps',
    tone: GROUP_STYLE[g]?.tone ?? 'primary',
    onPress: () => router.push({ pathname: '/hub/[group]', params: { group: g } } as never),
  }));

  return (
    <Screen tabs>
      <ScreenHeader title={t.hubUi.tabProfile} right={<ThemeToggle />} />

      <FadeIn>
        <HeroCard onPress={() => router.push('/analytics' as never)}>
          <View style={styles.progRow}>
            <SunMark size={112} half lit={Math.min(streak, 7)} rays={7} />
            <View style={styles.progText}>
              <Text style={styles.progTag}>{t.hubUi.progressNow.toUpperCase()}</Text>
              <CountUp value={streak} style={styles.progValue} />
              <Text style={styles.progLabel}>{t.progress.streakDays}</Text>
              <View style={styles.progChip}>
                <Ionicons name="checkmark-done" size={14} color={colors.success} />
                <Text style={styles.progChipText}>{done}/{tasks.length} {t.main.tasksDone}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.progLink}>{t.hubUi.openStats} ›</Text>
        </HeroCard>
      </FadeIn>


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

      <SectionRow title={t.hubUi.account} />
      <ActionGrid items={accountItems} />

      <SectionRow title={t.hubUi.all} />
      <CardGrid items={groupItems} />

      <SectionRow title={t.hubUi.legal} />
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
      <AppFooter withInset={false} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  progRow: { flexDirection: 'row', alignItems: 'center' },
  progText: { flex: 1, marginStart: spacing.lg },
  progTag: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  progValue: { color: colors.brand, fontSize: 44, fontWeight: '900', letterSpacing: -2, lineHeight: 48 },
  progLabel: { color: colors.text, fontSize: font.small, fontWeight: '700' },
  progChip: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  progChipText: { color: colors.success, fontSize: font.caption, fontWeight: '800', marginStart: 4 },
  progLink: { color: colors.primary, fontSize: font.small, fontWeight: '800', marginTop: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  notice: { marginTop: spacing.md, borderColor: colors.warning },
  noticeTitle: { color: colors.warning, fontSize: font.body, fontWeight: '700' },
  noticeBody: { color: colors.muted, fontSize: font.small, marginTop: spacing.xs, lineHeight: 20 },
  gap: { height: spacing.xl },
  cta: { marginTop: spacing.xl },
}));
