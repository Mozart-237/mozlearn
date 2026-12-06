import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, StateView } from '../../components/ui/Layout';
import Logo from '../../components/Logo';
import { Card, ListItem, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadHome, setTaskDone, type HomeData } from '../../features/home/repository';
import type { PlanKind } from '../../features/plan/generatePlan';
import { colors, font, radius, spacing } from '../../theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const KIND_ICON: Record<PlanKind, IconName> = {
  lesson: 'book-outline',
  quiz: 'help-circle-outline',
  flashcards: 'albums-outline',
  mock: 'stopwatch-outline',
  review: 'analytics-outline',
  rest: 'moon-outline',
};

export default function HomeTab() {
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
        <Skeleton height={140} radiusSize={24} style={styles.gap} />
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
      <Logo size={40} />
      <Text style={styles.hello}>{t.home.greeting}</Text>
      <Text style={styles.name}>{data.name || t.onboarding.goalTitle}</Text>

      {!data.hasPlan ? (
        <StateView
          kind="empty"
          title={t.main.noPlan}
          actionLabel={t.main.createPlan}
          onAction={createPlan}
        />
      ) : (
        <>
          {data.examName ? (
            <Card style={styles.exam}>
              <View style={styles.examTop}>
                <Text style={styles.examTag}>{t.onboarding.examDate.toUpperCase()}</Text>
                <View style={styles.examIcon}>
                  <Ionicons name="trophy" size={18} color={colors.accent} />
                </View>
              </View>
              <Text style={styles.examName}>{data.examName}</Text>
              <Text style={styles.examDays}>
                {data.daysLeft === 0
                  ? t.main.examDay
                  : `${data.daysLeft ?? 0} ${t.home.daysLeft}`}
              </Text>
              {data.isExample ? (
                <Text style={styles.example}>{t.learn.exampleBadge}</Text>
              ) : null}
            </Card>
          ) : null}

          <View style={styles.statsRow}>
            <Card style={styles.stat}>
              <Ionicons name="flame" size={22} color={colors.accent} />
              <Text style={styles.statValue}>{data.streak}</Text>
              <Text style={styles.statLabel}>{t.progress.streakDays}</Text>
            </Card>
            <Card style={styles.stat}>
              <Ionicons name="checkmark-done" size={22} color={colors.primary} />
              <Text style={styles.statValue}>
                {doneCount}/{tasks.length}
              </Text>
              <Text style={styles.statLabel}>{t.main.tasksDone}</Text>
            </Card>
          </View>

          <SectionTitle>{t.home.todayPlan}</SectionTitle>

          {data.tasks.length === 0 ? (
            <Card>
              <Text style={styles.empty}>{t.main.noTasks}</Text>
            </Card>
          ) : onlyRest ? (
            <Card style={styles.restCard}>
              <Ionicons name="moon-outline" size={26} color={colors.primary} />
              <Text style={styles.restText}>{t.main.restDay}</Text>
            </Card>
          ) : (
            <>
              <ProgressBar value={ratio} style={styles.progress} />
              {tasks.map((task) => (
                <ListItem
                  key={task.id}
                  title={kindLabel[task.kind]}
                  subtitle={
                    [
                      task.subjectName,
                      task.durationMin > 0
                        ? `${task.durationMin} ${t.learn.minutesShort}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  }
                  icon={KIND_ICON[task.kind]}
                  right={
                    <Pressable
                      onPress={() => {
                        toggle(task.id, !task.done).catch(() => undefined);
                      }}
                      hitSlop={10}
                      accessibilityRole="checkbox"
                      accessibilityLabel={t.learn.markDone}
                      accessibilityState={{ checked: task.done }}
                    >
                      <Ionicons
                        name={task.done ? 'checkmark-circle' : 'ellipse-outline'}
                        size={30}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { marginBottom: spacing.md },
  hello: { color: colors.muted, fontSize: font.small, marginTop: spacing.xl },
  name: { color: colors.text, fontSize: font.headline, fontWeight: '800', marginTop: 2 },
  exam: { marginTop: spacing.xl, borderRadius: radius.lg, padding: spacing.xl },
  examTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  examTag: { color: colors.primary, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  examIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examName: { color: colors.text, fontSize: font.title, fontWeight: '800', marginTop: spacing.md },
  examDays: { color: colors.accent, fontSize: font.subtitle, fontWeight: '700', marginTop: 4 },
  example: { color: colors.warning, fontSize: font.caption, marginTop: spacing.sm },
  statsRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  stat: { flex: 1 },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: spacing.sm },
  statLabel: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  progress: { marginBottom: spacing.md },
  empty: { color: colors.muted, fontSize: font.body },
  restCard: { flexDirection: 'row', alignItems: 'center' },
  restText: { color: colors.text, fontSize: font.body, marginStart: spacing.md, flex: 1 },
});
