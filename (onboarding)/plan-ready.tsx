import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadPlanPreview, type PlanPreview } from '../../features/onboarding/repository';
import type { PlanKind } from '../../features/plan/generatePlan';
import { font, spacing } from '../../theme/tokens';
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

function formatDay(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number);
  try {
    return new Date(y, m - 1, d).toLocaleDateString(lang, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return date;
  }
}

export default function PlanReady() {
  const { styles, colors } = useStyles();
  const { t, lang, db, completeOnboarding } = useApp();
  const router = useRouter();
  const [preview, setPreview] = useState<PlanPreview | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!db) return;
    let off = false;
    loadPlanPreview(db)
      .then((value) => {
        if (!off) setPreview(value);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!off) setLoaded(true);
      });
    return () => {
      off = true;
    };
  }, [db]);

  const kindLabel: Record<PlanKind, string> = {
    lesson: t.flow.kindLesson,
    quiz: t.flow.kindQuiz,
    flashcards: t.flow.kindFlashcards,
    mock: t.flow.kindMock,
    review: t.flow.kindReview,
    rest: t.flow.kindRest,
  };

  const start = async () => {
    await completeOnboarding();
    router.replace('/home');
  };

  return (
    <Screen>
      <ScreenHeader title={t.onboarding.planReadyTitle} subtitle={t.onboarding.planReadyBody} />

      {!loaded ? (
        <Skeleton height={96} radiusSize={16} />
      ) : preview ? (
        <>
          <View style={styles.stats}>
            <Card style={styles.stat}>
              <Text style={styles.statValue}>{preview.totalDays}</Text>
              <Text style={styles.statLabel}>{t.flow.prepDays}</Text>
            </Card>
            <Card style={styles.stat}>
              <Text style={styles.statValue}>{preview.mockCount}</Text>
              <Text style={styles.statLabel}>{t.flow.mockCount}</Text>
            </Card>
            <Card style={styles.stat}>
              <Text style={styles.statValue}>{preview.restDays}</Text>
              <Text style={styles.statLabel}>{t.flow.restDays}</Text>
            </Card>
          </View>

          <SectionTitle>{t.flow.firstDays}</SectionTitle>
          {preview.days.slice(0, 5).map((day) => (
            <Card key={day.date} style={styles.day}>
              <Text style={styles.dayTitle}>{formatDay(day.date, lang)}</Text>
              {day.items.map((item, i) => (
                <View key={`${day.date}_${i}`} style={styles.item}>
                  <Ionicons name={KIND_ICON[item.kind]} size={18} color={colors.primary} />
                  <Text style={styles.itemText}>
                    {kindLabel[item.kind]}
                    {item.durationMin > 0
                      ? ` · ${item.durationMin} ${t.learn.minutesShort}`
                      : ''}
                  </Text>
                </View>
              ))}
            </Card>
          ))}

          {preview.isExample ? <Text style={styles.notice}>{t.flow.exampleNotice}</Text> : null}
        </>
      ) : null}

      <Button label={t.flow.startStudying} onPress={start} fullWidth style={styles.cta} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, padding: spacing.md },
  statValue: { color: colors.text, fontSize: 26, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  day: { marginBottom: spacing.sm },
  dayTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', marginBottom: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  itemText: { color: colors.muted, fontSize: font.small, marginStart: spacing.sm },
  notice: { color: colors.warning, fontSize: font.small, marginTop: spacing.md },
  cta: { marginTop: spacing.xl },
}));
