import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import { HubList } from '../../components/ui/HubList';
import { useApp } from '../../state/AppContext';
import { listSubjects, type SubjectItem } from '../../db/repositories';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function LearnTab() {
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [subjects, setSubjects] = useState<SubjectItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    listSubjects(db, lang)
      .then(setSubjects)
      .catch(() => {
        setSubjects([]);
        setFailed(true);
      });
  }, [db, lang]);

  useFocusEffect(load);

  return (
    <Screen tabs>
      <ScreenHeader title={t.learn.title} />

      <ListItem
        title={t.catalog.title}
        subtitle={t.catalog.subtitle}
        icon="ribbon-outline"
        onPress={() => router.push('/catalog')}
      />

      <SectionTitle>{t.learn.subjects}</SectionTitle>

      {subjects === null ? (
        <View>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />
          ))}
        </View>
      ) : failed ? (
        <StateView
          kind="error"
          title={t.states.errorTitle}
          body={t.states.errorBody}
          actionLabel={t.common.retry}
          onAction={load}
        />
      ) : subjects.length === 0 ? (
        <StateView kind="empty" title={t.states.emptyTitle} />
      ) : (
        subjects.map((subject) => (
          <ListItem
            key={subject.id}
            title={subject.name}
            icon={subject.icon as IconName}
            onPress={() => router.push({ pathname: '/content/subject', params: { id: subject.id } })}
          />
        ))
      )}
      <HubList placement="learn" />
    </Screen>
  );
}
