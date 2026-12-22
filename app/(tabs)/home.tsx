import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, StateView, ThemeToggle } from '../../components/ui/Layout';
import Logo from '../../components/Logo';
import { crumb } from '../../db/crumb';
import { Card, HeroCard, IconTile, ListItem, Pill, ProgressBar, SectionTitle, Skeleton, type Tone } from '../../components/ui/Display';
import { CountUp, FadeIn, PressableScale } from '../../components/ui/Motion';
import { HubList } from '../../components/ui/HubList';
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
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gap: { marginBottom: spacing.md },
  hello: { color: colors.muted, fontSize: font.small, marginTop: spacing.xl },
  name: { color: colors.text, fontSize: font.headline + 2, fontWeight: '900', marginTop: 2, letterSpacing: -0.5 },
  hero: { marginTop: spacing.lg },
  heroTag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroName: { color: colors.onHero, fontSize: font.title, fontWeight: '900', marginTop: spacing.md, paddingEnd: 70 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.md },
  heroDays: { color: colors.brand, fontSize: 52, fontWeight: '900', letterSpacing: -2, lineHeight: 56 },
  heroDaysLabel: { color: colors.onHero, fontSize: font.subtitle, fontWeight: '700', marginStart: spacing.sm, marginBottom: 8 },
  heroBadge: { marginTop: spacing.md },
  heroTrophy: {
    position: 'absolute',
    top: spacing.xl,
    end: spacing.xl,
    width: 44,
    height: 44,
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

  const shortcuts: { label: string; icon: IconName; tone: Tone; to: string }[] = [
    { label: t.exercises.title, icon: 'flash', tone: 'brand', to: '/exercises' },
    { label: t.study.annales, icon: 'document-text', tone: 'primary', to: '/annales' },
    { label: t.study.notebookTitle, icon: 'journal', tone: 'success', to: '/notebook' },
    { label: t.catalog.title, icon: 'ribbon', tone: 'warning', to: '/catalog' },
  ];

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

  return (
    <Screen tabs>
      {header}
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
              <HeroCard style={styles.hero}>
                <Text style={styles.heroTag}>{t.onboarding.examDate.toUpperCase()}</Text>
                <View style={styles.heroTrophy}>
                  <Ionicons name="trophy" size={22} color={colors.brand} />
                </View>
                <Text style={styles.heroName}>{data.examName}</Text>
                {data.daysLeft === 0 ? (
                  <Text style={[styles.heroDays, { fontSize: 32, lineHeight: 40, marginTop: spacing.md }]}>{t.main.examDay}</Text>
                ) : (
                  <View style={styles.heroRow}>
                    <CountUp value={data.daysLeft ?? 0} style={styles.heroDays} />
                    <Text style={styles.heroDaysLabel}>{t.home.daysLeft}</Text>
                  </View>
                )}
                {data.isExample ? (
                  <View style={styles.heroBadge}>
                    <Pill label={t.learn.exampleBadge} tone="brand" icon="information-circle" />
                  </View>
                ) : null}
              </HeroCard>
            </FadeIn>
          ) : null}

          <FadeIn delay={160}>
            <View style={styles.statsRow}>
              <Card style={styles.stat}>
                <IconTile icon="flame" tone="brand" size={40} />
                <Text style={styles.statValue}>{data.streak}</Text>
                <Text style={styles.statLabel}>{t.progress.streakDays}</Text>
              </Card>
              <Card style={styles.stat}>
                <IconTile icon="checkmark-done" tone="success" size={40} />
                <Text style={styles.statValue}>
                  {doneCount}/{tasks.length}
                </Text>
                <Text style={styles.statLabel}>{t.main.tasksDone}</Text>
              </Card>
            </View>
          </FadeIn>

          <SectionTitle>{t.exercises.shortcuts}</SectionTitle>
          <FadeIn delay={220}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quick}>
              {shortcuts.map((s) => (
                <PressableScale
                  key={s.to}
                  onPress={() => router.push(s.to as never)}
                  accessibilityRole="button"
                  accessibilityLabel={s.label}
                  style={styles.tile}
                >
                  <IconTile icon={s.icon} tone={s.tone} size={42} />
                  <Text style={styles.tileLabel} numberOfLines={2}>
                    {s.label}
                  </Text>
                </PressableScale>
              ))}
            </ScrollView>
          </FadeIn>

          <SectionTitle>{t.home.todayPlan}</SectionTitle>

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
      <HubList placement="home" />
    </Screen>
  );
}
