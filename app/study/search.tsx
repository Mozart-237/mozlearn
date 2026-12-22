import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Input from '../../components/ui/Input';
import { ListItem } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { searchContent, type SearchHit } from '../../features/study/search';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function SearchScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_c1;
  const router = useRouter();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!db) return;
    if (q.trim().length < 2) {
      setHits(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const r = await searchContent(db, q);
        if (!cancelled) { setHits(r); setFailed(false); }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, 220);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, db]);

  const kind = { lesson: c.searchLesson, flashcard: c.searchFlashcard, question: c.searchQuestion };
  const open = (h: SearchHit) => {
    if (h.kind === 'lesson') router.push({ pathname: '/study/lesson', params: { id: h.ref } });
    else if (h.kind === 'flashcard') router.push('/study/cards' as never);
    else router.push('/study/qcm' as never);
  };

  return (
    <Screen>
      <ScreenHeader title={c.searchTitle} onBack={() => router.back()} backLabel={t.common.back} />
      <Input value={q} onChangeText={setQ} placeholder={c.searchPlaceholder} icon="search-outline" autoCorrect={false} returnKeyType="search" accessibilityLabel={c.searchTitle} />
      {failed ? <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} /> : hits === null ? (
        <Text style={styles.hint}>{c.searchHint}</Text>
      ) : hits.length === 0 ? (
        <StateView kind="empty" title={c.searchEmpty} body={c.searchEmptyBody} />
      ) : hits.map((h, i) => (
        <ListItem key={`${h.kind}:${h.ref}`} index={i} title={h.title.slice(0, 120)} subtitle={`${kind[h.kind]} · ${h.snippet}`}
          icon={h.kind === 'lesson' ? 'document-text-outline' : h.kind === 'flashcard' ? 'albums-outline' : 'help-circle-outline'} onPress={() => open(h)} />
      ))}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm },
}));
