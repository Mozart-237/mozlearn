import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Skeleton } from '../../components/ui/Display';
import RichText from '../../components/content/RichText';
import { useApp } from '../../state/AppContext';
import { loadLesson, setLessonCompleted, type LessonDetail } from '../../features/content/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function LessonScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [lesson, setLesson] = useState<LessonDetail | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!db || !id) return;
    try {
      // Les leçons LaTeX (générées par IA, packs) s'affichent dans le lecteur dédié
      const fmt = await db.getFirstAsync<{ format: string | null }>('SELECT format FROM lessons WHERE id = ?', [id]);
      if (fmt?.format === 'latex') {
        router.replace({ pathname: '/study/lesson', params: { id } });
        return;
      }
      setLesson(await loadLesson(db, id, lang));
    } catch {
      setLesson(null);
    }
  }, [db, id, lang, router]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const header = (
    <ScreenHeader
      title={lesson?.title ?? t.study.lessons}
      subtitle={lesson ? `${lesson.topicName}${lesson.durationMin ? ` · ${lesson.durationMin} ${t.study.minutes}` : ''}` : undefined}
      onBack={() => router.back()}
      backLabel={t.common.back}
    />
  );

  if (lesson === undefined) {
    return (
      <Screen>
        {header}
        <Skeleton height={200} radiusSize={16} />
      </Screen>
    );
  }
  if (lesson === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.study.notFound} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  const toggleDone = async () => {
    if (!db) return;
    setBusy(true);
    setError(null);
    try {
      await setLessonCompleted(db, lesson.id, !lesson.completed);
      await load();
    } catch (e) {
      setError(e instanceof Error && e.message === 'no_user' ? t.study.needProfile : t.states.errorTitle);
    } finally {
      setBusy(false);
    }
  };

  const go = (target: string | null) => {
    if (target) router.replace({ pathname: '/content/lesson', params: { id: target } });
  };

  return (
    <Screen readingLine>
      {header}
      {!lesson.reviewed ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeTitle}>{t.study.unreviewedTitle}</Text>
          <Text style={styles.noticeBody}>{t.study.unreviewedBody}</Text>
        </Card>
      ) : null}

      <RichText source={lesson.body} />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        label={lesson.completed ? t.study.markUndone : t.study.markDone}
        icon={lesson.completed ? 'close-circle-outline' : 'checkmark-circle-outline'}
        variant={lesson.completed ? 'secondary' : 'primary'}
        onPress={toggleDone}
        loading={busy}
        fullWidth
        style={styles.cta}
      />

      <View style={styles.nav}>
        <Button label={t.study.prevLesson} variant="ghost" disabled={!lesson.prevId} onPress={() => go(lesson.prevId)} />
        <Button label={t.study.nextLesson} variant="ghost" disabled={!lesson.nextId} onPress={() => go(lesson.nextId)} />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  notice: { borderColor: colors.warning, marginBottom: spacing.lg },
  noticeTitle: { color: colors.warning, fontSize: font.body, fontWeight: '700' },
  noticeBody: { color: colors.muted, fontSize: font.small, marginTop: 4, lineHeight: 20 },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.md },
  cta: { marginTop: spacing.xl },
  nav: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
}));
