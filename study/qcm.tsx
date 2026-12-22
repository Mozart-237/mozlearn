import React, { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { ListItem, Pill, Skeleton } from '../../components/ui/Display';
import QuestionCard from '../../components/content/QuestionCard';
import { useApp } from '../../state/AppContext';
import { QUESTION_COLUMNS, hydrateQuestions } from '../../features/content/repository';
import type { QuestionData } from '../../features/content/questions';
import { recordPractice } from '../../features/notebook/repository';
import { listChapters } from '../../features/study/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const SET_SIZE = 10;

export default function QcmScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_c1 as unknown as Record<string, string>;
  const router = useRouter();
  const { chapter } = useLocalSearchParams<{ chapter?: string }>();
  const [chapters, setChapters] = useState<{ chapter: string; n: number; reviewed: number }[] | null>(null);
  const [queue, setQueue] = useState<QuestionData[] | null>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  const start = useCallback(async (ch: string) => {
    if (!db) return;
    try {
      const rows = await db.getAllAsync<never>(
        `SELECT ${QUESTION_COLUMNS} FROM questions q WHERE q.chapter = ? AND q.published = 1 ORDER BY RANDOM() LIMIT ?`,
        [ch, SET_SIZE],
      );
      setQueue(await hydrateQuestions(db, rows, lang));
      setIndex(0);
    } catch {
      setFailed(true);
    }
  }, [db, lang]);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      setChapters(await listChapters(db));
      if (chapter) await start(chapter);
    } catch {
      setFailed(true);
      setChapters([]);
    }
  }, [db, chapter, start]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const stop = () => setQueue(null);
  const header = <ScreenHeader title={c.qcmTitle} subtitle={queue === null ? c.qcmIntro : undefined} onBack={() => (queue === null ? router.back() : stop())} backLabel={t.common.back} />;
  const current = queue && index < queue.length ? queue[index] : null;

  if (queue !== null) {
    return (
      <Screen>
        {header}
        <Pill label={c.qcmLabel} tone="warning" />
        {current ? (
          <QuestionCard
            key={current.id}
            question={current}
            position={`${t.study.questionOf} ${index + 1} / ${queue.length}`}
            onResult={(o) => { if (db) recordPractice(db, current, o.result, o.timeMs).catch(() => undefined); }}
            onNext={() => setIndex(index + 1)}
            nextLabel={index + 1 >= queue.length ? c.qcmFinish : c.qcmNext}
          />
        ) : (
          <StateView kind="empty" title={queue.length === 0 ? c.qcmNone : c.qcmDone} body={queue.length === 0 ? undefined : c.qcmDoneBody} actionLabel={c.qcmRestart} onAction={stop} />
        )}
      </Screen>
    );
  }
  return (
    <Screen>
      {header}
      {chapters === null ? [0, 1, 2].map((i) => <Skeleton key={i} height={68} radiusSize={16} style={{ marginBottom: 10 }} />) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      ) : chapters.length === 0 ? (
        <StateView kind="empty" title={c.qcmNone} body={c.noLessonsBody} />
      ) : (
        <>
          <Text style={styles.note}>{c.qcmLabel}</Text>
          {chapters.map((ch, i) => (
            <ListItem key={ch.chapter} index={i} title={c[`ch_${ch.chapter}`] ?? ch.chapter} subtitle={`${ch.n} ${c.qcmCount}${ch.reviewed ? '' : ` · ${c.tagNotReviewed}`}`} icon="help-circle-outline" tone="warning" onPress={() => start(ch.chapter)} />
          ))}
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  note: { color: colors.warning, fontSize: font.small, fontWeight: '700', marginBottom: spacing.md },
}));
