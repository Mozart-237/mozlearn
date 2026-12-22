import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import QuestionCard, { type QuestionOutcome } from '../../components/content/QuestionCard';
import { useApp } from '../../state/AppContext';
import { inlineToPlain } from '../../features/content/richtext';
import type { QuestionData } from '../../features/content/questions';
import {
  loadDueQuestions,
  loadNotebook,
  removeFromNotebook,
  submitReview,
  type NotebookSummary,
} from '../../features/notebook/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

function day(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export default function NotebookScreen() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [summary, setSummary] = useState<NotebookSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [queue, setQueue] = useState<QuestionData[] | null>(null); // null = pas en révision
  const [index, setIndex] = useState(0);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      setSummary(await loadNotebook(db, lang));
    } catch {
      setFailed(true);
      setSummary({ total: 0, due: 0, mastered: 0, items: [] });
    }
  }, [db, lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const start = async () => {
    if (!db) return;
    try {
      const due = await loadDueQuestions(db, lang, 10);
      setQueue(due);
      setIndex(0);
    } catch {
      setFailed(true);
    }
  };

  const stop = async () => {
    setQueue(null);
    await load();
  };

  const onResult = async (q: QuestionData, outcome: QuestionOutcome) => {
    if (!db) return;
    try {
      await submitReview(db, q.id, outcome.result.status === 'correct');
    } catch {
      // la révision continue ; elle sera reprogrammée au prochain essai
    }
  };

  const header = (
    <ScreenHeader
      title={t.study.notebookTitle}
      subtitle={queue === null ? t.study.notebookIntro : undefined}
      onBack={() => (queue === null ? router.back() : stop())}
      backLabel={t.common.back}
    />
  );

  if (summary === null) {
    return (
      <Screen>
        {header}
        {[0, 1].map((i) => (
          <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />
        ))}
      </Screen>
    );
  }

  // ----- Séance de révision -----
  if (queue !== null) {
    const current = index < queue.length ? queue[index] : null;
    return (
      <Screen>
        {header}
        {current ? (
          <QuestionCard
            key={current.id}
            question={current}
            position={`${t.study.questionOf} ${index + 1} / ${queue.length}`}
            onResult={(outcome) => {
              onResult(current, outcome);
            }}
            onNext={() => setIndex(index + 1)}
            nextLabel={index + 1 >= queue.length ? t.study.finish : t.study.nextQuestion}
          />
        ) : (
          <StateView
            kind="empty"
            title={queue.length === 0 ? t.study.nothingDue : t.study.reviewDoneTitle}
            body={queue.length === 0 ? undefined : t.study.reviewDoneBody}
            actionLabel={t.common.close}
            onAction={stop}
          />
        )}
      </Screen>
    );
  }

  // ----- Vue d'ensemble -----
  return (
    <Screen>
      {header}

      <Card style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{summary.due}</Text>
          <Text style={styles.statLabel}>{t.study.dueNow}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{summary.total}</Text>
          <Text style={styles.statLabel}>{t.study.inNotebook}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{summary.mastered}</Text>
          <Text style={styles.statLabel}>{t.study.masteredLabel}</Text>
        </View>
      </Card>

      {failed ? <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} /> : null}

      {summary.total === 0 && !failed ? (
        <StateView kind="empty" title={t.study.emptyNotebook} />
      ) : (
        <View>
          <Button
            label={t.study.startReview}
            icon="refresh-outline"
            onPress={start}
            disabled={summary.due === 0}
            fullWidth
            style={styles.cta}
          />
          {summary.due === 0 ? <Text style={styles.hint}>{t.study.nothingDue}</Text> : null}

          <SectionTitle>{t.study.notebookTitle}</SectionTitle>
          {summary.items.map((item) => (
            <ListItem
              key={item.questionId}
              title={inlineToPlain(item.statement)}
              subtitle={[
                t.study.errorTypes[item.errorType],
                item.topicName,
                `${item.wrongCount} ${t.study.timesWrong}`,
                item.mastered ? t.study.masteredLabel : item.due ? t.study.dueNow : `${t.study.nextReview} ${day(item.dueAt)}`,
              ].join(' · ')}
              icon={item.mastered ? 'trophy-outline' : item.due ? 'alert-circle-outline' : 'time-outline'}
              right={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.study.remove}
                  hitSlop={10}
                  onPress={async () => {
                    if (!db) return;
                    try {
                      await removeFromNotebook(db, item.questionId);
                    } finally {
                      await load();
                    }
                  }}
                >
                  <Ionicons name="trash-outline" size={20} color={colors.muted} />
                </Pressable>
              }
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  stats: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: spacing.lg },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { color: colors.primary, fontSize: font.headline, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: font.caption, textAlign: 'center', marginTop: 2 },
  cta: { marginTop: spacing.sm },
  hint: { color: colors.muted, fontSize: font.small, marginTop: spacing.sm },
}));
