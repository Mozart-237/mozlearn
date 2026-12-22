import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, StateView } from '../../components/ui/Layout';
import { Pill, ProgressBar, Skeleton } from '../../components/ui/Display';
import { PressableScale } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import MockQuestion from '../../features/mock/ui/MockQuestion';
import { useApp } from '../../state/AppContext';
import type { QuestionData } from '../../features/content/questions';
import {
  finalizeSession, finishPaper, heartbeat, isSessionFinished, loadMockSession, loadQuestionsByIds, recordMockEvent, saveMockAnswer, setPaused,
  type MockPaperState,
} from '../../features/mock/repository';
import { formatHms, lockPolicy, remainingSecFor, timeLevel, type LockMode, type TimerState } from '../../features/mock/timer';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  paperName: { color: colors.muted, fontSize: font.caption, fontWeight: '800', flex: 1, marginEnd: spacing.sm },
  clock: { fontSize: font.title, fontWeight: '900', letterSpacing: 1 },
  gauge: { marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.lg },
  dot: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  dotText: { fontSize: font.small, fontWeight: '800' },
  nav: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  navBtn: { flex: 1 },
  submit: { marginTop: spacing.xl },
  badges: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm, flexWrap: 'wrap' },
  paused: { alignItems: 'center', paddingVertical: spacing.xxl },
  pausedText: { color: colors.muted, fontSize: font.body, marginVertical: spacing.lg, textAlign: 'center' },
}));

// Écran d'épreuve : navigation verrouillée en mode strict, minuteur horodaté (survit à la mise en veille),
// réponses enregistrées à chaque modification pour pouvoir reprendre après une interruption.
export default function MockPaper() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const { session, paper } = useLocalSearchParams<{ session?: string; paper?: string }>();

  const [questions, setQuestions] = useState<QuestionData[] | null>(null);
  const [paperState, setPaperState] = useState<MockPaperState | null>(null);
  const [mode, setMode] = useState<LockMode>('strict');
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [closing, setClosing] = useState(false);

  const shownAt = useRef(Date.now());
  const closingRef = useRef(false);
  const lastBeat = useRef(0);

  useEffect(() => {
    if (!db || !session || !paper) return;
    let off = false;
    (async () => {
      const s = await loadMockSession(db, session, lang);
      const p = s?.papers.find((x) => x.paperId === paper);
      if (!s || !p || p.status !== 'running' || !p.timer) {
        router.replace({ pathname: '/mock/run', params: { session } });
        return;
      }
      const qs = await loadQuestionsByIds(db, p.questionIds, lang);
      if (off) return;
      setMode(s.mode);
      setPaperState(p);
      setAnswers(p.answers);
      setFlags(p.flags);
      setTimer(p.timer);
      setQuestions(qs);
      shownAt.current = Date.now();
    })().catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, [db, session, paper, lang, router]);

  const policy = lockPolicy(mode);
  const currentId = questions?.[index]?.id;

  // temps passé sur la question courante, ajouté à l'enregistrement quand on la quitte
  const flushTime = useCallback(async () => {
    if (!db || !session || !paper || !currentId) return;
    const spent = Date.now() - shownAt.current;
    shownAt.current = Date.now();
    await saveMockAnswer(db, session, paper, currentId, { addTimeMs: spent }).catch(() => false);
  }, [db, session, paper, currentId]);

  const close = useCallback(
    async (reason: 'submit' | 'expired') => {
      if (!db || !session || !paper || closingRef.current) return;
      closingRef.current = true;
      setClosing(true);
      try {
        await flushTime();
        await finishPaper(db, session, paper, reason);
        if (await isSessionFinished(db, session)) {
          await finalizeSession(db, session);
          router.replace({ pathname: '/mock/result', params: { session } });
        } else {
          router.replace({ pathname: '/mock/run', params: { session } });
        }
      } catch {
        closingRef.current = false;
        setClosing(false);
        setFailed(true);
      }
    },
    [db, session, paper, flushTime, router],
  );

  // battement : affichage chaque seconde, enregistrement de l'heure vue toutes les 15 s
  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (db && session && paper && n - lastBeat.current > 15000) {
        lastBeat.current = n;
        heartbeat(db, session, paper, n).then((h) => setTimer(h.timer)).catch(() => undefined);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [timer !== null, db, session, paper]); // eslint-disable-line react-hooks/exhaustive-deps

  const left = timer ? remainingSecFor(timer, now) : 0;
  useEffect(() => {
    if (timer && questions && left <= 0) close('expired').catch(() => undefined);
  }, [timer, questions, left, close]);

  // sortie de l'application : consignée en mode strict ; au retour on revérifie le temps
  useEffect(() => {
    if (!db || !session || !paper) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background' || st === 'inactive') {
        if (policy.recordLeaves) recordMockEvent(db, session, paper, 'leave').catch(() => undefined);
      } else if (st === 'active') {
        if (policy.recordLeaves) recordMockEvent(db, session, paper, 'return').catch(() => undefined);
        const n = Date.now();
        setNow(n);
        heartbeat(db, session, paper, n).then((h) => setTimer(h.timer)).catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, [db, session, paper, policy.recordLeaves]);

  const leave = useCallback(() => {
    Alert.alert(policy.blockBack ? c.leaveStrictTitle : c.leaveTitle, policy.blockBack ? c.leaveStrictBody : c.leaveBody, [
      { text: c.stay, style: 'cancel' },
      {
        text: c.leave,
        style: 'destructive',
        onPress: () => {
          flushTime().finally(() => router.replace({ pathname: '/mock/run', params: { session } }));
        },
      },
    ]);
  }, [policy.blockBack, c, flushTime, router, session]);

  // verrouillage de navigation : le bouton retour système ne quitte pas l'épreuve sans confirmation
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  }, [leave]);

  const onChange = (id: string, raw: string | null) => {
    setAnswers((a) => ({ ...a, [id]: raw }));
    if (db && session && paper) saveMockAnswer(db, session, paper, id, { raw }).catch(() => undefined);
  };
  const onFlag = (id: string) => {
    const next = !flags[id];
    setFlags((f) => ({ ...f, [id]: next }));
    if (db && session && paper) saveMockAnswer(db, session, paper, id, { flagged: next }).catch(() => undefined);
  };
  const goTo = (i: number) => {
    if (!questions || i < 0 || i >= questions.length) return;
    flushTime().catch(() => undefined);
    setIndex(i);
  };

  const togglePause = async () => {
    if (!db || !session || !paper) return;
    const t2 = await setPaused(db, session, paper, timer?.pausedAt === null, Date.now()).catch(() => null);
    if (t2) setTimer(t2);
  };

  const confirmSubmit = () => {
    if (!questions) return;
    const blank = questions.filter((q) => !answers[q.id]).length;
    Alert.alert(c.submitTitle, blank > 0 ? c.submitBlank.replace('{n}', String(blank)) : c.submitBody, [
      { text: c.stay, style: 'cancel' },
      { text: c.submit, style: 'destructive', onPress: () => close('submit') },
    ]);
  };

  if (failed) {
    return (
      <Screen>
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.back} onAction={() => router.replace({ pathname: '/mock/run', params: { session } })} />
      </Screen>
    );
  }
  if (!questions || !timer || !paperState) {
    return (
      <Screen>
        <Skeleton height={26} radiusSize={10} style={{ marginBottom: 14 }} />
        <Skeleton height={240} radiusSize={20} />
      </Screen>
    );
  }
  if (questions.length === 0) {
    return (
      <Screen>
        <StateView kind="empty" title={c.noQuestionsPill} actionLabel={t.common.back} onAction={leave} />
      </Screen>
    );
  }

  const level = timeLevel(left, timer.durationSec);
  const clockColor = level === 'urgent' ? colors.danger : level === 'warning' ? colors.warning : colors.primary;
  const paused = timer.pausedAt !== null;
  const q = questions[index];
  const answeredCount = questions.filter((x) => answers[x.id]).length;

  return (
    <Screen>
      <View style={styles.bar}>
        <PressableScale onPress={leave} accessibilityRole="button" accessibilityLabel={c.leave} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <Ionicons name="exit-outline" size={24} color={colors.muted} />
        </PressableScale>
        <Text style={styles.paperName} numberOfLines={1}>
          {paperState.name}
        </Text>
        <Text style={[styles.clock, { color: clockColor }]} accessibilityLabel={`${c.timeLeft} ${formatHms(left)}`} accessibilityLiveRegion={level === 'urgent' ? 'polite' : 'none'}>
          {formatHms(left)}
        </Text>
      </View>
      <View style={styles.gauge}>
        <ProgressBar value={timer.durationSec > 0 ? left / timer.durationSec : 0} height={8} color={clockColor} />
      </View>
      <View style={styles.badges}>
        <Pill label={mode === 'strict' ? c.modeStrict : c.modeTraining} tone={mode === 'strict' ? 'danger' : 'primary'} icon={mode === 'strict' ? 'lock-closed' : 'school'} />
        <Pill label={`${answeredCount}/${questions.length} ${c.answered}`} tone="success" />
        {timer.clockBackMs > 0 ? <Pill label={c.clockBack} tone="warning" icon="warning" /> : null}
      </View>

      {paused ? (
        <View style={styles.paused}>
          <Ionicons name="pause-circle" size={64} color={colors.primary} />
          <Text style={styles.pausedText}>{c.pausedText}</Text>
          <Button label={c.resume} icon="play" variant="brand" onPress={togglePause} />
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {questions.map((x, i) => {
              const done = Boolean(answers[x.id]);
              const cur = i === index;
              const bg = cur ? colors.primary : done ? colors.successSoft : colors.card;
              const border = flags[x.id] ? colors.warning : cur ? colors.primary : done ? colors.success : colors.border;
              return (
                <PressableScale
                  key={x.id}
                  onPress={() => goTo(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.question} ${i + 1}${done ? `, ${c.answered}` : ''}${flags[x.id] ? `, ${c.flag}` : ''}`}
                  style={[styles.dot, { backgroundColor: bg, borderColor: border }]}
                >
                  <Text style={[styles.dotText, { color: cur ? '#FFFFFF' : colors.text }]}>{i + 1}</Text>
                </PressableScale>
              );
            })}
          </View>
          <MockQuestion
            key={q.id}
            question={q}
            position={`${c.question} ${index + 1} / ${questions.length}`}
            value={answers[q.id] ?? null}
            onChange={(raw) => onChange(q.id, raw)}
            flagged={Boolean(flags[q.id])}
            onFlag={() => onFlag(q.id)}
          />
          <View style={styles.nav}>
            <Button label={c.previous} variant="secondary" icon="arrow-back" disabled={index === 0} onPress={() => goTo(index - 1)} style={styles.navBtn} />
            <Button label={c.next} variant="primary" icon="arrow-forward" disabled={index + 1 >= questions.length} onPress={() => goTo(index + 1)} style={styles.navBtn} />
          </View>
          {policy.allowPause ? <Button label={c.pause} icon="pause" variant="ghost" onPress={togglePause} style={{ marginTop: spacing.sm }} /> : null}
          <Button label={c.submit} icon="checkmark-done" variant="brand" fullWidth loading={closing} onPress={confirmSubmit} style={styles.submit} />
        </>
      )}
    </Screen>
  );
}
