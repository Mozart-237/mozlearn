import React, { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, ProgressBar, Skeleton } from '../../components/ui/Display';
import { PressableScale } from '../../components/ui/Motion';
import RichText from '../../components/content/RichText';
import { useApp } from '../../state/AppContext';
import { listDecks, loadCardSession, rateCard, type Deck } from '../../features/study/repository';
import { formatInterval, previewIntervals, RATINGS, type CardWithState, type Rating } from '../../features/study/flashcards';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function CardsScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const c = t.wp_c1;
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [queue, setQueue] = useState<CardWithState[] | null>(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      setDecks(await listDecks(db, lang));
    } catch {
      setFailed(true);
      setDecks([]);
    }
  }, [db, lang]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const start = async (topicId: string | null) => {
    if (!db) return;
    try {
      setQueue(await loadCardSession(db, topicId, lang));
      setIndex(0);
      setShown(false);
      setError(null);
    } catch {
      setFailed(true);
    }
  };
  const stop = async () => {
    setQueue(null);
    await load();
  };

  const current = queue && index < queue.length ? queue[index] : null;
  const now = useMemo(() => Date.now(), [current?.id]);
  const previews = useMemo(() => (current ? previewIntervals(current.state, now) : null), [current, now]);

  const rate = async (r: Rating) => {
    if (!db || !current) return;
    try {
      await rateCard(db, current.id, r);
      setIndex(index + 1);
      setShown(false);
    } catch (e) {
      setError(e instanceof Error && e.message === 'no_user' ? c.needProfile : t.states.errorTitle);
    }
  };
  const label = (m: number) => {
    const f = formatInterval(m);
    return `${f.value} ${f.unit === 'min' ? c.intervalMin : f.unit === 'h' ? c.intervalHour : c.intervalDay}`;
  };
  const ratingLabel: Record<Rating, string> = { again: c.rateAgain, hard: c.rateHard, good: c.rateGood, easy: c.rateEasy };

  const header = (
    <ScreenHeader title={c.cardsTitle} subtitle={queue === null ? c.cardsIntro : undefined} onBack={() => (queue === null ? router.back() : stop())} backLabel={t.common.back} />
  );

  if (queue !== null) {
    return (
      <Screen>
        {header}
        {current ? (
          <View>
            <Text style={styles.counter}>{`${c.cardOf} ${index + 1} / ${queue.length}`}</Text>
            <ProgressBar value={index / queue.length} />
            <Card style={styles.card}>
              <Pill label={c.cardsNotReviewed} tone="warning" />
              <View style={styles.face} accessibilityLabel={current.front}>
                <RichText source={current.front} />
              </View>
              {shown ? (
                <View style={styles.back}>
                  <RichText source={current.back} />
                </View>
              ) : null}
            </Card>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {!shown ? (
              <Button label={c.showAnswer} icon="eye-outline" onPress={() => setShown(true)} fullWidth />
            ) : (
              <View style={styles.rates}>
                {RATINGS.map((r) => (
                  <PressableScale key={r} onPress={() => rate(r)} accessibilityRole="button" accessibilityLabel={`${ratingLabel[r]} (${label(previews?.[r] ?? 0)})`} style={[styles.rate, r === 'again' ? styles.rateAgain : r === 'good' ? styles.rateGood : null]}>
                    <Text style={styles.rateLabel}>{ratingLabel[r]}</Text>
                    <Text style={styles.rateSub}>{label(previews?.[r] ?? 0)}</Text>
                  </PressableScale>
                ))}
              </View>
            )}
          </View>
        ) : (
          <StateView kind="empty" title={queue.length === 0 ? c.cardsNothing : c.cardsDone} body={queue.length === 0 ? undefined : c.cardsDoneBody} actionLabel={t.common.close} onAction={stop} />
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      {decks === null ? (
        [0, 1].map((i) => <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      ) : decks.length === 0 ? (
        <StateView kind="empty" title={c.cardsEmpty} body={c.noLessonsBody} />
      ) : (
        <View>
          <Button label={`${c.startSession} · ${c.deckAll}`} icon="play-outline" onPress={() => start(null)} fullWidth style={styles.all} />
          {decks.map((d, i) => (
            <ListItem
              key={d.topicId}
              index={i}
              title={d.name}
              subtitle={`${d.due} ${c.deckDue} · ${d.fresh} ${c.deckNew} · ${d.total} ${c.deckTotal}`}
              icon="albums-outline"
              tone={d.due > 0 ? 'warning' : 'primary'}
              onPress={() => start(d.topicId)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  counter: { color: colors.muted, fontSize: font.caption, fontWeight: '800', marginBottom: spacing.sm },
  card: { marginVertical: spacing.lg, minHeight: 180 },
  face: { marginTop: spacing.md },
  back: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  rates: { flexDirection: 'row', gap: spacing.sm },
  rate: { flex: 1, minHeight: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.sm },
  rateAgain: { borderColor: colors.danger },
  rateGood: { borderColor: colors.success },
  rateLabel: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  rateSub: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  error: { color: colors.danger, fontSize: font.small, marginBottom: spacing.md },
  all: { marginBottom: spacing.lg },
}));
