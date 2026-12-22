import React, { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import RichText from '../../components/content/RichText';
import { useApp } from '../../state/AppContext';
import { loadTopic, type TopicDetail } from '../../features/content/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function TopicScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [topic, setTopic] = useState<TopicDetail | null | undefined>(undefined);
  const [showFormulas, setShowFormulas] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!db || !id) return;
      let off = false;
      loadTopic(db, id, lang)
        .then((value) => !off && setTopic(value))
        .catch(() => !off && setTopic(null));
      return () => {
        off = true;
      };
    }, [db, id, lang]),
  );

  const header = (
    <ScreenHeader title={topic?.name ?? t.learn.title} onBack={() => router.back()} backLabel={t.common.back} />
  );

  if (topic === undefined) {
    return (
      <Screen>
        {header}
        {[0, 1].map((i) => (
          <Skeleton key={i} height={80} radiusSize={16} style={{ marginBottom: 10 }} />
        ))}
      </Screen>
    );
  }
  if (topic === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.study.notFound} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      {topic.summary ? <Text style={styles.summary}>{topic.summary}</Text> : null}

      {topic.formulas ? (
        <Card style={styles.formulas}>
          <Text style={styles.formulasTitle}>{t.study.formulas}</Text>
          <Text style={styles.formulasHint}>{t.study.formulasHint}</Text>
          {showFormulas ? <RichText source={topic.formulas} /> : null}
          <Button
            label={showFormulas ? t.study.hideFormulas : t.study.showFormulas}
            variant="secondary"
            icon={showFormulas ? 'chevron-up' : 'chevron-down'}
            onPress={() => setShowFormulas(!showFormulas)}
            style={styles.toggle}
          />
        </Card>
      ) : null}

      <SectionTitle>{t.study.lessons}</SectionTitle>
      {topic.lessons.length === 0 ? (
        <StateView kind="empty" title={t.study.noLessons} />
      ) : (
        topic.lessons.map((lesson) => (
          <ListItem
            key={lesson.id}
            title={lesson.title}
            subtitle={[
              lesson.durationMin ? `${lesson.durationMin} ${t.study.minutes}` : null,
              `${t.study.level} ${lesson.difficulty}`,
              lesson.completed ? t.study.completed : null,
              !lesson.reviewed ? t.study.unreviewedShort : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            icon={lesson.completed ? 'checkmark-circle' : 'book-outline'}
            onPress={() => router.push({ pathname: '/content/lesson', params: { id: lesson.id } })}
          />
        ))
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  summary: { color: colors.muted, fontSize: font.body, lineHeight: 22, marginBottom: spacing.lg },
  formulas: { marginBottom: spacing.md },
  formulasTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '700' },
  formulasHint: { color: colors.muted, fontSize: font.small, marginTop: 2, marginBottom: spacing.md },
  toggle: { marginTop: spacing.md },
}));
