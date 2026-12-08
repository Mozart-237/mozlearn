import React, { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { ListItem, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listTopics, loadSubjectName, type TopicItem } from '../../features/content/repository';

export default function SubjectScreen() {
  const { t, lang, db } = useApp();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [name, setName] = useState('');
  const [topics, setTopics] = useState<TopicItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!db || !id) return;
      let off = false;
      Promise.all([loadSubjectName(db, id, lang), listTopics(db, id, lang)])
        .then(([n, list]) => {
          if (off) return;
          setName(n);
          setTopics(list);
        })
        .catch(() => {
          if (off) return;
          setFailed(true);
          setTopics([]);
        });
      return () => {
        off = true;
      };
    }, [db, id, lang]),
  );

  return (
    <Screen>
      <ScreenHeader title={name || t.learn.title} onBack={() => router.back()} backLabel={t.common.back} />
      {topics === null ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={80} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} />
      ) : topics.length === 0 ? (
        <StateView kind="empty" title={t.study.noTopics} />
      ) : (
        topics.map((topic) => (
          <ListItem
            key={topic.id}
            title={topic.name}
            subtitle={
              topic.lessonCount > 0
                ? `${topic.completedCount}/${topic.lessonCount} ${t.study.lessonsDone}${topic.hasFormulas ? ` · ${t.study.formulas}` : ''}`
                : topic.summary
            }
            icon="library-outline"
            progress={topic.lessonCount > 0 ? topic.completedCount / topic.lessonCount : undefined}
            onPress={() => router.push({ pathname: '/content/topic', params: { id: topic.id } })}
          />
        ))
      )}
    </Screen>
  );
}
