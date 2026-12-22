import React, { useCallback, useState } from 'react';
import { Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { ListItem, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listAllAnnotations, removeAnnotation, type AnnotationItem } from '../../features/study/repository';
import { makeStyles } from '../../theme/ThemeContext';

export default function NotesScreen() {
  const { colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_c1;
  const router = useRouter();
  const [items, setItems] = useState<AnnotationItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      setItems(await listAllAnnotations(db, lang));
    } catch {
      setFailed(true);
      setItems([]);
    }
  }, [db, lang]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const kind = { highlight: c.notesHighlight, note: c.notesNote, bookmark: c.notesBookmark };
  const icon = { highlight: 'color-fill-outline', note: 'chatbubble-ellipses-outline', bookmark: 'bookmark-outline' } as const;
  return (
    <Screen>
      <ScreenHeader title={c.notesTitle} onBack={() => router.back()} backLabel={t.common.back} />
      {items === null ? [0, 1].map((i) => <Skeleton key={i} height={68} radiusSize={16} style={{ marginBottom: 10 }} />) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      ) : items.length === 0 ? (
        <StateView kind="empty" title={c.notesEmpty} body={c.notesEmptyBody} />
      ) : items.map((a, i) => (
        <ListItem key={a.id} index={i} title={a.note ?? (a.quote || a.lessonTitle)} subtitle={`${kind[a.kind]} · ${a.lessonTitle}`} icon={icon[a.kind]}
          tone={a.kind === 'bookmark' ? 'brand' : 'primary'}
          onPress={() => router.push({ pathname: '/study/lesson', params: { id: a.lessonId } })}
          right={
            <Pressable accessibilityRole="button" accessibilityLabel={t.common.delete} hitSlop={12} onPress={async () => { try { await removeAnnotation(db!, a.id); } finally { load(); } }}>
              <Ionicons name="trash-outline" size={20} color={colors.muted} />
            </Pressable>
          } />
      ))}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({}));
