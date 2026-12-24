import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, StateView, ThemeToggle } from '../../components/ui/Layout';
import Logo from '../../components/Logo';
import { crumb } from '../../db/crumb';
import { Card, HeroCard, IconTile, ListItem, Pill, ProgressBar, SectionTitle, Skeleton, type Tone } from '../../components/ui/Display';
import { getNetworkSample } from '../../features/offline/network';
import { CountUp, FadeIn, PressableScale } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import { SunMark } from '../../components/brand/Sun';
import { ActionGrid, Carousel, SectionRow, type TileItem } from '../../components/ui/Tiles';
import { entryById, GROUP_STYLE, nonEmptyGroups } from '../../features/hub/categories';
import { useApp } from '../../state/AppContext';
import { loadHome, setTaskDone, type HomeData } from '../../features/home/repository';
import type { PlanKind } from '../../features/plan/generatePlan';
import { elevation, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const KIND_ICON: Record<PlanKind, IconName> = {
  lesson: 'book-outline',
  quiz: 'help-circle-outline',
  flashcards: 'albums-outline',
  mock: 'stopwatch-outline',
  review: 'analytics-outline',
  rest: 'moon-outline',
};

const KIND_TONE: Record<PlanKind, Tone> = {
  lesson: 'primary',
  quiz: 'brand',
  flashcards: 'success',
  mock: 'danger',
  review: 'warning',
  rest: 'primary',
};

const useStyles = makeStyles((colors, mode) => ({
  dial: { alignItems: 'center', marginTop: spacing.md, paddingVertical: spacing.lg },
  dialSun: { width: 280, height: 157, alignItems: 'center' },
  dialCenter: { position: 'absolute', bottom: 2, alignItems: 'center', justifyContent: 'flex-end' },
  calm: { alignSelf: 'flex-start', backgroundColor: colors.primarySoft, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14, marginBottom: 8 },
  calmText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  pillWrap: { position: 'absolute', top: 8, left: 0, right: 0, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14 },
  pillText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  dialDays: { color: colors.brand, fontSize: 56, fontWeight: '900', letterSpacing: -2, lineHeight: 60 },
  dialExamDay: { color: colors.brand, fontSize: 26, fontWeight: '900' },
  dialLabel: { color: colors.muted, fontSize: font.body, fontWeight: '700', marginTop: spacing.sm },
  dialName: { color: colors.text, fontSize: font.subtitle + 2, fontWeight: '900', textAlign: 'center', marginTop: 2, marginBottom: spacing.sm, paddingHorizontal: spacing.lg },
  mission: { marginTop: spacing.md },
  missionTag: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  missionTitle: { color: colors.text, fontSize: font.title, fontWeight: '900', marginTop: 4 },
  missionSub: { color: colors.muted, fontSize: font.small, marginTop: 2, marginBottom: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gap: { marginBottom: spacing.md },
  hello: { color: colors.muted, fontSize: font.small, marginTop: spacing.lg },
  name: { color: colors.text, fontSize: font.headline + 2, fontWeight: '900', marginTop: 2, letterSpacing: -0.5 },
  hero: { marginTop: spacing.md, padding: spacing.lg },
  heroCta: { marginTop: spacing.md },
  strip: { flexDirection: 'row', marginTop: spacing.md, padding: spacing.md },
  stripCell: { flex: 1, alignItems: 'center' },
  stripSep: { width: 1, backgroundColor: colors.border, marginVertical: 4 },
  stripValue: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 4 },
  stripLabel: { color: colors.muted, fontSize: 11, marginTop: 1, textAlign: 'center' },
  heroTag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroName: { color: colors.onHero, fontSize: font.subtitle + 2, fontWeight: '900', marginTop: spacing.sm, paddingEnd: 60 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.md },
  heroDays: { color: colors.brand, fontSize: 44, fontWeight: '900', letterSpacing: -2, lineHeight: 48 },
  heroDaysLabel: { color: colors.onHero, fontSize: font.subtitle, fontWeight: '700', marginStart: spacing.sm, marginBottom: 8 },
  heroBadge: { marginTop: spacing.md },
  heroTrophy: {
    position: 'absolute',
    top: spacing.lg,
    end: spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 16,
    backgroundColor: colors.heroSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  stat: { flex: 1 },
  statValue: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: spacing.sm },
  statLabel: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  quick: { paddingVertical: 4, paddingEnd: spacing.xl },
  tile: {
    width: 112,
    marginEnd: spacing.md,
    padding: spacing.md,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation(colors, mode, 1),
  },
  tileLabel: { color: colors.text, fontSize: font.small, fontWeight: '800', marginTop: spacing.md },
  progress: { marginBottom: spacing.md },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: font.body },
  restCard: { flexDirection: 'row', alignItems: 'center' },
  restText: { color: colors.text, fontSize: font.body, marginStart: spacing.md, flex: 1 },
  check: { padding: 2 },
}));

export default function HomeTab() {
  crumb('screen:home');
  const { styles, colors } = useStyles();
  const { t, lang, db, resetOnboarding } = useApp();
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [offline, setOffline] = useState(false);
  React.useEffect(() => { getNetworkSample().then((n) => setOffline(!n.online)).catch(() => undefined); }, []);

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    loadHome(db, lang)
      .then(setData)
      .catch(() => setFailed(true));
  }, [db, lang]);

  useFocusEffect(load);

  const kindLabel: Record<PlanKind, string> = {
    lesson: t.flow.kindLesson,
    quiz: t.flow.kindQuiz,
    flashcards: t.flow.kindFlashcards,
    mock: t.flow.kindMock,
    review: t.flow.kindReview,
    rest: t.flow.kindRest,
  };

  const toggle = async (id: string, done: boolean) => {
    if (!db || !data) return;
    setData({ ...data, tasks: data.tasks.map((x) => (x.id === id ? { ...x, done } : x)) });
    try {
      await setTaskDone(db, id, done);
    } finally {
      load();
    }
  };

  const createPlan = async () => {
    await resetOnboarding();
    router.replace('/welcome');
  };

  const hubQuick = (id: string, icon: IconName, tone: Tone): TileItem | null => {
    const e = entryById(id);
    return e ? { key: id, label: e.title(t), icon, tone, onPress: () => router.push(e.route as never) } : null;
  };
  const quickItems: TileItem[] = [
    { key: 'ex', label: t.exercises.title, icon: 'flash', tone: 'brand', onPress: () => router.push('/exercises' as never) },
    { key: 'an', label: t.study.annales, icon: 'document-text', tone: 'primary', onPress: () => router.push('/annales' as never) },
    hubQuick('d1.mock', 'stopwatch', 'danger'),
    hubQuick('c1.qcm', 'help-circle', 'warning'),
    hubQuick('e.chat', 'sparkles', 'brand'),
    hubQuick('c3.index', 'construct', 'primary'),
    { key: 'nb', label: t.study.notebookTitle, icon: 'journal', tone: 'success', onPress: () => router.push('/notebook' as never) },
    { key: 'ca', label: t.catalog.title, icon: 'ribbon', tone: 'warning', onPress: () => router.push('/catalog' as never) },
  ].filter(Boolean) as TileItem[];
  const exploreItems: TileItem[] = nonEmptyGroups()
    .filter((g) => g !== 'a1')
    .map((g) => ({
      key: g,
      label: t.hubGroups[g] ?? g,
      icon: GROUP_STYLE[g]?.icon ?? 'apps',
      tone: GROUP_STYLE[g]?.tone ?? 'primary',
      onPress: () => router.push({ pathname: '/hub/[group]', params: { group: g } } as never),
    }));

  const header = (
    <View style={styles.top}>
      <Logo size={40} />
      <ThemeToggle />
    </View>
  );

  if (failed) {
    return (
      <Screen tabs scroll={false}>
        <StateView
          kind="error"
          title={t.states.errorTitle}
          body={t.states.errorBody}
          actionLabel={t.common.retry}
          onAction={load}
        />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen tabs>
        <Skeleton height={44} radiusSize={12} style={styles.gap} />
        <Skeleton height={170} radiusSize={24} style={styles.gap} />
        <Skeleton height={72} radiusSize={16} style={styles.gap} />
        <Skeleton height={72} radiusSize={16} />
      </Screen>
    );
  }

  const tasks = data.tasks.filter((x) => x.kind !== 'rest');
  const onlyRest = data.tasks.length > 0 && tasks.length === 0;
  const doneCount = tasks.filter((x) => x.done).length;
  const ratio = tasks.length > 0 ? doneCount / tasks.length : 0;
  const mission = tasks.find((x) => !x.done) ?? null;

  return (
    <Screen
      tabs
      onScrollY={(y) => setCollapsed((c) => (c ? y > 120 : y > 220))}
      overlay={
        collapsed && data.examName ? (
          <FadeIn style={styles.pillWrap} distance={-8} duration={200}>
            <View style={styles.pill} pointerEvents="none">
              <SunMark size={28} lit={Math.min(data.streak, 7)} rays={7} />
              <Text style={styles.pillText}>{data.daysLeft === 0 ? t.main.examDay : `${data.daysLeft ?? 0} ${t.home.daysLeft}`}</Text>
            </View>
          </FadeIn>
        ) : null
      }
    >
      {header}
      {offline ? <View style={styles.calm}><Text style={styles.calmText}>{t.hubUi.offlineCalm}</Text></View> : null}
      <FadeIn>
        <Text style={styles.hello}>{t.home.greeting}</Text>
        <Text style={styles.name}>{data.name || t.onboarding.goalTitle}</Text>
      </FadeIn>

      {!data.hasPlan ? (
        <StateView kind="empty" title={t.main.noPlan} actionLabel={t.main.createPlan} onAction={createPlan} />
      ) : (
        <>
          {data.examName ? (
            <FadeIn delay={80}>
              <PressableScale onPress={() => router.push('/catalog' as never)} scaleTo={0.98} style={styles.dial} accessibilityRole="button" accessibilityLabel={data.examName}>
                <View style={styles.dialSun}>
                  <SunMark size={280} half rays={14} lit={Math.min(data.streak, 14)} />
                  <View style={styles.dialCenter} pointerEvents="none">
                    {data.daysLeft === 0 ? (
                      <Text style={styles.dialExamDay}>{t.main.examDay}</Text>
                    ) : (
                      <CountUp value={data.daysLeft ?? 0} style={styles.dialDays} />
                    )}
                  </View>
                </View>
                <Text style={styles.dialLabel}>{data.daysLeft === 0 ? '' : t.home.daysLeft}</Text>
                <Text style={styles.dialName} numberOfLines={2}>{data.examName}</Text>
                {data.isExample ? <Pill label={t.learn.exampleBadge} tone="brand" icon="information-circle" /> : null}
              </PressableScale>
            </FadeIn>
          ) : null}

          {mission ? (
            <FadeIn delay={120}>
              <Card style={styles.mission}>
                <Text style={styles.missionTag}>{t.home.todayPlan.toUpperCase()}</Text>
                <Text style={styles.missionTitle}>{kindLabel[mission.kind]}</Text>
                <Text style={styles.missionSub}>
                  {[mission.subjectName, mission.durationMin > 0 ? `${mission.durationMin} ${t.learn.minutesShort}` : null].filter(Boolean).join(' · ')}
                </Text>
                <Button label={t.hubUi.start} icon="play" fullWidth onPress={() => router.push('/exercises' as never)} />
              </Card>
            </FadeIn>
          ) : null}

          <FadeIn delay={140}>
            <Card style={styles.strip}>
              <View style={styles.stripCell}>
                <Ionicons name="flame" size={22} color={colors.brand} />
                <Text style={styles.stripValue}>{data.streak}</Text>
                <Text style={styles.stripLabel}>{t.progress.streakDays}</Text>
              </View>
              <View style={styles.stripSep} />
              <View style={styles.stripCell}>
                <Ionicons name="checkmark-done" size={22} color={colors.success} />
                <Text style={styles.stripValue}>{doneCount}/{tasks.length}</Text>
                <Text style={styles.stripLabel}>{t.main.tasksDone}</Text>
              </View>
              <View style={styles.stripSep} />
              <View style={styles.stripCell}>
                <Ionicons name="speedometer" size={22} color={colors.primary} />
                <Text style={styles.stripValue}>{Math.round(ratio * 100)} %</Text>
                <Text style={styles.stripLabel}>{t.hubUi.today}</Text>
              </View>
            </Card>
          </FadeIn>

          <SectionRow title={t.hubUi.quick} />
          <ActionGrid items={quickItems} />

          <SectionRow title={t.home.todayPlan} />

          {data.tasks.length === 0 ? (
            <Card>
              <Text style={styles.empty}>{t.main.noTasks}</Text>
            </Card>
          ) : onlyRest ? (
            <Card style={styles.restCard}>
              <IconTile icon="moon" tone="primary" size={44} />
              <Text style={styles.restText}>{t.main.restDay}</Text>
            </Card>
          ) : (
            <>
              <View style={styles.progress}>
                <View style={styles.progressHead}>
                  <Text style={styles.progressText}>{t.main.tasksDone}</Text>
                  <Text style={styles.progressText}>{Math.round(ratio * 100)} %</Text>
                </View>
                <ProgressBar value={ratio} height={10} color={ratio >= 1 ? colors.success : colors.primary} />
              </View>
              {tasks.map((task, index) => (
                <ListItem
                  key={task.id}
                  index={index}
                  title={kindLabel[task.kind]}
                  subtitle={
                    [task.subjectName, task.durationMin > 0 ? `${task.durationMin} ${t.learn.minutesShort}` : null]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  }
                  icon={KIND_ICON[task.kind]}
                  tone={task.done ? 'success' : KIND_TONE[task.kind]}
                  right={
                    <Pressable
                      onPress={() => {
                        toggle(task.id, !task.done).catch(() => undefined);
                      }}
                      hitSlop={10}
                      style={styles.check}
                      accessibilityRole="checkbox"
                      accessibilityLabel={t.learn.markDone}
                      accessibilityState={{ checked: task.done }}
                    >
                      <Ionicons
                        name={task.done ? 'checkmark-circle' : 'ellipse-outline'}
                        size={32}
                        color={task.done ? colors.success : colors.faint}
                      />
                    </Pressable>
                  }
                />
              ))}
            </>
          )}
        </>
      )}
      <SectionRow title={t.hubUi.explore} />
      <Carousel items={exploreItems} />
    </Screen>
  );
}
