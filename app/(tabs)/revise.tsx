import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { CardGrid, SectionRow, type TileItem } from '../../components/ui/Tiles';
import { hubEntries } from '../../features/hub/registry';
import { useApp } from '../../state/AppContext';
import { listSubjects, type SubjectItem } from '../../db/repositories';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function ReviseTab() {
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

  const hub: TileItem[] = hubEntries('learn').map((e) => ({
    key: e.id,
    label: e.title(t),
    sub: e.subtitle?.(t),
    icon: e.icon,
    tone: e.tone ?? 'primary',
    onPress: () => router.push(e.route as never),
  }));

  return (
    <Screen tabs>
      <ScreenHeader title={t.learn.title} />

      <Button
        label={t.catalog.title}
        icon="ribbon"
        fullWidth
        onPress={() => router.push('/catalog')}
      />

      <SectionRow title={t.hubUi.explore} />
      <CardGrid items={hub} />

      <SectionRow title={t.learn.subjects} />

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
        <CardGrid
          items={subjects.map((subject) => ({
            key: subject.id,
            label: subject.name,
            icon: subject.icon as IconName,
            tone: 'primary',
            onPress: () => router.push({ pathname: '/content/subject', params: { id: subject.id } }),
          }))}
        />
      )}
    </Screen>
  );
}
