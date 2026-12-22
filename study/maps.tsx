import React, { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ListItem, Pill, Skeleton } from '../../components/ui/Display';
import MindMapView from '../../components/latex/MindMapView';
import { useApp } from '../../state/AppContext';
import { listMindMaps, loadMindMap, type MindMapItem } from '../../features/study/repository';
import type { MindMapData } from '../../features/study/mindmap';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function MapsScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_c1;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [list, setList] = useState<MindMapItem[] | null>(null);
  const [map, setMap] = useState<{ title: string; reviewed: boolean; data: MindMapData } | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      if (id) setMap(await loadMindMap(db, id, lang));
      else setList(await listMindMaps(db, lang));
    } catch {
      setFailed(true);
      setList([]);
      setMap(null);
    }
  }, [db, lang, id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const back = () => (id ? router.replace('/study/maps') : router.back());
  if (id) {
    return (
      <Screen>
        <ScreenHeader title={map?.title ?? c.mapsTitle} onBack={back} backLabel={t.common.back} />
        {map === undefined && !failed ? <Skeleton height={320} radiusSize={16} /> : map ? (
          <>
            {!map.reviewed ? <Pill label={c.mapsNotReviewed} tone="warning" /> : null}
            <Card style={styles.card}><MindMapView data={map.data} accessibilityLabel={map.title} /></Card>
            <Text style={styles.hint}>{map.data.nodes.map((n) => n.label).join(' · ')}</Text>
          </>
        ) : <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />}
      </Screen>
    );
  }
  return (
    <Screen>
      <ScreenHeader title={c.mapsTitle} subtitle={c.mapsIntro} onBack={back} backLabel={t.common.back} />
      {list === null ? <Skeleton height={72} radiusSize={16} /> : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      ) : list.length === 0 ? (
        <StateView kind="empty" title={c.mapsEmpty} body={c.noLessonsBody} />
      ) : list.map((m, i) => (
        <ListItem key={m.id} index={i} title={m.title} subtitle={`${m.topicName}${m.reviewed ? '' : ` · ${c.tagNotReviewed}`}`} icon="git-network-outline" tone="success"
          onPress={() => router.push({ pathname: '/study/maps', params: { id: m.id } })} />
      ))}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { marginTop: spacing.md, padding: spacing.sm },
  hint: { color: colors.muted, fontSize: font.caption, marginTop: spacing.md, lineHeight: 18 },
}));
