import React, { useCallback, useMemo, useState } from 'react';
import { Animated, PanResponder, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, ProgressBar, Skeleton } from '../../components/ui/Display';
import { PressableScale } from '../../components/ui/Motion';
import FlipCard from '../../components/ui/FlipCard';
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

  // Glissement : droite = « Bien », gauche = « À revoir » (uniquement quand la réponse est affichée)
  const dx = React.useRef(new Animated.Value(0)).current;
  const rateRef = React.useRef<(r: Rating) => void>(() => undefined);
  const shownRef = React.useRef(false);
  shownRef.current = shown;
  const pan = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => shownRef.current && Math.abs(g.dx) > 16 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: Animated.event([null, { dx }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          Animated.timing(dx, { toValue: 0, duration: 150, useNativeDriver: false }).start();
          if (g.dx > 90) rateRef.current('good');
          else if (g.dx < -90) rateRef.current('again');
        },
      }),
    [dx],
  );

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
  rateRef.current = rate;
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
            <Animated.View style={[styles.card, { transform: [{ translateX: dx }, { rotate: dx.interpolate({ inputRange: [-200, 200], outputRange: ['-6deg', '6deg'] }) }] }]} {...pan.panHandlers}>
              <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 24, backgroundColor: dx.interpolate({ inputRange: [-120, 0, 120], outputRange: ['rgba(247,127,20,0.28)', 'rgba(255,255,255,0)', 'rgba(26,144,72,0.28)'] }), zIndex: 2 }} />
              <FlipCard
                flipped={shown}
                onPress={() => setShown(!shown)}
                label={current.front}
                front={
                  <View>
                    <Pill label={c.cardsNotReviewed} tone="warning" />
                    <View style={styles.face}><RichText source={current.front} /></View>
                  </View>
                }
                back={<View style={styles.face}><RichText source={current.back} /></View>}
              />
            </Animated.View>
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
  card: { marginVertical: spacing.lg },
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
