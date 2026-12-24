import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, HeroCard, IconTile, Pill, ProgressBar, SectionTitle, Skeleton, type Tone } from '../../components/ui/Display';
import { Confetti, CountUp, FadeIn } from '../../components/ui/Motion';
import { useSuccessHaptic } from '../../components/ui/haptics';
import Collapsible from '../../components/ui/Collapsible';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import RichText from '../../components/content/RichText';
import QuestionCard, { type QuestionOutcome } from '../../components/content/QuestionCard';
import SolutionBlock from '../../components/content/SolutionBlock';
import ReportButton from '../../components/content/ReportButton';
import { useApp } from '../../state/AppContext';
import type { QuestionData } from '../../features/content/questions';
import { recordPractice } from '../../features/notebook/repository';
import { loadPracticeQuestions, loadTopicNames, saveAttempt, EMPTY_FILTERS } from '../../features/practice/repository';
import {
  formatClock,
  parseBand,
  parseCount,
  remainingSec,
  suggestedDurationSec,
  summarizeSession,
  type SessionEntry,
  type SessionSummary,
} from '../../features/practice/session';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type Done = {
  summary: SessionSummary;
  entries: SessionEntry[];
  topicNames: Record<string, string>;
  added: number;
  expired: boolean;
};

const useStyles = makeStyles((colors) => ({
  timerBox: { marginBottom: spacing.lg },
  timerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  timerText: { fontSize: font.title, fontWeight: '900', letterSpacing: 1 },
  timerLabel: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  progressRow: { marginBottom: spacing.lg },
  heroTag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroVerdict: { color: colors.onHero, fontSize: font.title + 2, fontWeight: '900', marginTop: spacing.sm },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.md },
  heroPercent: { color: colors.brand, fontSize: 56, fontWeight: '900', letterSpacing: -2, lineHeight: 60 },
  heroScore: { color: colors.onHero, fontSize: font.subtitle, fontWeight: '700', marginStart: spacing.md, marginBottom: 10 },
  heroBadge: { marginTop: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  cell: { width: '47%', flexGrow: 1 },
  cellValue: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: spacing.sm },
  cellLabel: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  lineLabel: { color: colors.muted, fontSize: font.small },
  lineValue: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: font.small, marginBottom: spacing.md, lineHeight: 20 },
  gainRow: { marginBottom: spacing.md },
  gainHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gainName: { color: colors.text, fontSize: font.small, fontWeight: '800', flex: 1, marginEnd: spacing.sm },
  gainLost: { color: colors.brand, fontSize: font.small, fontWeight: '900' },
  good: { color: colors.success, fontSize: font.body, fontWeight: '800' },
  rev: { marginBottom: spacing.sm },
  revHead: { flexDirection: 'row', alignItems: 'center' },
  revNum: { color: colors.text, fontSize: font.body, fontWeight: '900', marginStart: spacing.md, flex: 1 },
  revTime: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  revBody: { marginTop: spacing.md },
  actions: { marginTop: spacing.xl },
  space: { height: spacing.sm },
  center: { alignItems: 'center', paddingVertical: spacing.xl },
  timeUp: { color: colors.brand, fontSize: font.subtitle, fontWeight: '900', marginBottom: spacing.sm },
  statusIcon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
}));

export default function ExerciseSession() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const params = useLocalSearchParams<{
    subject?: string; topic?: string; exam?: string; band?: string; freq?: string; count?: string; timed?: string; r?: string;
  }>();
  const timed = params.timed === '1';

  const [questions, setQuestions] = useState<QuestionData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState<Done | null>(null);
  useSuccessHaptic(!!done && done.summary.percent >= 70);
  const [open, setOpen] = useState<string | null>(null);

  const startedAt = useRef(Date.now());
  const shownAt = useRef(Date.now());
  const entries = useRef<Record<string, SessionEntry>>({});
  const answers = useRef<Record<string, string | null>>({});
  const pending = useRef<Promise<unknown>[]>([]);
  const added = useRef(0);
  const finishing = useRef(false);
  const durationSec = useRef(0);
  const kind = useRef<'practice' | 'chapter'>('practice');

  // Chargement des questions (une nouvelle séance à chaque changement de `r`)
  useEffect(() => {
    if (!db) return;
    let off = false;
    setQuestions(null);
    setFailed(false);
    setDone(null);
    setIndex(0);
    setOpen(null);
    entries.current = {};
    answers.current = {};
    pending.current = [];
    added.current = 0;
    finishing.current = false;
    kind.current = params.topic ? 'chapter' : 'practice';
    const filters = {
      ...EMPTY_FILTERS,
      topicId: params.topic || null,
      subjectId: params.subject || null,
      examId: params.exam || null,
      band: parseBand(params.band),
      minFrequency: Number(params.freq) || 0,
    };
    loadPracticeQuestions(db, filters, parseCount(params.count), lang)
      .then((list) => {
        if (off) return;
        startedAt.current = Date.now();
        shownAt.current = Date.now();
        durationSec.current = suggestedDurationSec(list);
        setQuestions(list);
      })
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, [db, lang, params.r, params.topic, params.subject, params.exam, params.band, params.freq, params.count]);

  const finish = useCallback(
    async (expired: boolean) => {
      if (!db || !questions || finishing.current) return;
      finishing.current = true;
      const finishedAt = Date.now();
      await Promise.all(pending.current).catch(() => undefined);
      const all: SessionEntry[] = questions.map(
        (q) =>
          entries.current[q.id] ?? {
            questionId: q.id,
            topicId: q.topicId,
            difficulty: q.difficulty,
            status: 'blank',
            score: 0,
            maxScore: q.points,
            timeMs: 0,
            skipped: true,
          },
      );
      try {
        await saveAttempt(db, { kind: kind.current, startedAt: startedAt.current, finishedAt, expired, entries: all, answers: answers.current });
      } catch {
        // le bilan reste affiché même si l'historique n'a pas pu être enregistré
      }
      const topicNames = await loadTopicNames(db, [...new Set(all.map((e) => e.topicId))], lang).catch(() => ({}));
      setDone({ summary: summarizeSession(all), entries: all, topicNames, added: added.current, expired });
    },
    [db, questions, lang],
  );

  // Minuteur du mode chronométré
  useEffect(() => {
    if (!timed || !questions || done) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [timed, questions, done]);

  const left = remainingSec(startedAt.current, now, durationSec.current);
  useEffect(() => {
    if (timed && questions && !done && durationSec.current > 0 && left <= 0) {
      finish(true).catch(() => undefined);
    }
  }, [timed, questions, done, left, finish]);

  const advance = () => {
    if (!questions) return;
    if (index + 1 >= questions.length) {
      finish(false).catch(() => undefined);
    } else {
      shownAt.current = Date.now();
      setIndex(index + 1);
    }
  };

  const onResult = (q: QuestionData, outcome: QuestionOutcome) => {
    entries.current[q.id] = {
      questionId: q.id,
      topicId: q.topicId,
      difficulty: q.difficulty,
      status: outcome.result.status,
      score: outcome.result.score,
      maxScore: outcome.result.maxScore,
      timeMs: outcome.timeMs,
      skipped: false,
    };
    answers.current[q.id] = outcome.answer;
    if (db) {
      pending.current.push(
        recordPractice(db, q, outcome.result, outcome.timeMs)
          .then((type) => {
            if (type) added.current += 1;
          })
          .catch(() => undefined),
      );
    }
  };

  const skip = (q: QuestionData) => {
    entries.current[q.id] = {
      questionId: q.id,
      topicId: q.topicId,
      difficulty: q.difficulty,
      status: 'blank',
      score: 0,
      maxScore: q.points,
      timeMs: Date.now() - shownAt.current,
      skipped: true,
    };
    advance();
  };

  const confirmQuit = () => {
    if (done || !questions || questions.length === 0) {
      router.back();
      return;
    }
    Alert.alert(t.exercises.quitTitle, t.exercises.quitBody, [
      { text: t.exercises.stay, style: 'cancel' },
      { text: t.exercises.leave, style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const header = (
    <ScreenHeader
      title={timed ? t.exercises.timed : t.exercises.title}
      subtitle={done ? t.exercises.resultsTitle : undefined}
      onBack={confirmQuit}
      backLabel={t.common.back}
    />
  );

  if (failed) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }
  if (!questions) {
    return (
      <Screen>
        {header}
        <Skeleton height={20} radiusSize={10} style={{ marginBottom: 14 }} />
        <Skeleton height={220} radiusSize={20} />
      </Screen>
    );
  }
  if (questions.length === 0) {
    return (
      <Screen>
        {header}
        <StateView kind="empty" title={t.exercises.noneMatch} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  // ---------- Bilan ----------
  if (done) {
    const s = done.summary;
    const verdict =
      s.percent >= 80 ? t.exercises.verdictGreat : s.percent >= 60 ? t.exercises.verdictGood : s.percent >= 40 ? t.exercises.verdictKeep : t.exercises.verdictTry;
    const cells: { label: string; value: number; icon: React.ComponentProps<typeof Ionicons>['name']; tone: Tone }[] = [
      { label: t.exercises.correctLabel, value: s.correct, icon: 'checkmark-circle', tone: 'success' },
      { label: t.exercises.partialLabel, value: s.partial, icon: 'remove-circle', tone: 'warning' },
      { label: t.exercises.wrongLabel, value: s.wrong, icon: 'close-circle', tone: 'brand' },
      { label: t.exercises.skippedLabel, value: s.skipped, icon: 'play-skip-forward-circle', tone: 'primary' },
    ];
    const slowestIndex = s.slowestQuestionId ? questions.findIndex((q) => q.id === s.slowestQuestionId) + 1 : 0;
    const maxLost = s.byTopic[0]?.lost ?? 1;
    const topicIds = [...new Set(done.entries.map((e) => e.topicId))];
    const strongTopics = topicIds.filter((id) => done.entries.filter((e) => e.topicId === id).every((e) => e.status === 'correct'));

    return (
      <Screen>
        {header}
        <FadeIn>
          <HeroCard>
            <View style={{ alignItems: 'center', marginBottom: 8 }}>
              <AnimatedSun size={130} target={Math.round((s.percent / 100) * 7)} />
            </View>
            <Text style={styles.heroTag}>{t.exercises.resultsTitle.toUpperCase()}</Text>
            <Text style={styles.heroVerdict}>{verdict}</Text>
            {s.percent < 70 ? <Text style={styles.heroTag}>{t.exercises.nextPoints}</Text> : null}
            <View style={styles.heroRow}>
              <CountUp value={s.percent} suffix=" %" style={styles.heroPercent} />
              <Text style={styles.heroScore}>
                {s.score} / {s.maxScore} {t.exercises.points}
              </Text>
            </View>
            {done.expired ? (
              <View style={styles.heroBadge}>
                <Pill label={t.exercises.timeUp} tone="brand" icon="alarm" />
              </View>
            ) : null}
          </HeroCard>
        </FadeIn>

        <View style={styles.grid}>
          {cells.map((c, i) => (
            <FadeIn key={c.label} delay={100 + i * 60} style={styles.cell}>
              <Card>
                <IconTile icon={c.icon} tone={c.tone} size={38} />
                <Text style={styles.cellValue}>{c.value}</Text>
                <Text style={styles.cellLabel}>{c.label}</Text>
              </Card>
            </FadeIn>
          ))}
        </View>

        <Collapsible title={t.exercises.strengthsTitle} icon="trophy-outline" defaultOpen>
          {strongTopics.length === 0 ? (
            <Text style={styles.hint}>{t.exercises.strengthsNone}</Text>
          ) : (
            strongTopics.map((id) => (
              <Text key={id} style={styles.good}>{done.topicNames[id] ?? id}</Text>
            ))
          )}
        </Collapsible>

        <Collapsible title={t.exercises.gainTitle} icon="trending-up-outline">
        {s.byTopic.length === 0 ? (
          <View>
            <Text style={styles.good}>{t.exercises.gainNone}</Text>
          </View>
        ) : (
          <View>
            <Text style={styles.hint}>{t.exercises.gainHint}</Text>
            {s.byTopic.map((g) => (
              <View key={g.topicId} style={styles.gainRow}>
                <View style={styles.gainHead}>
                  <Text style={styles.gainName} numberOfLines={1}>
                    {done.topicNames[g.topicId] ?? g.topicId}
                  </Text>
                  <Text style={styles.gainLost}>
                    −{g.lost} {t.exercises.points}
                  </Text>
                </View>
                <ProgressBar value={g.lost / maxLost} height={8} color={colors.brand} />
              </View>
            ))}
          </View>
        )}

        </Collapsible>
        <Collapsible title={t.exercises.timeTitle} icon="time-outline">
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{t.exercises.totalTime}</Text>
            <Text style={styles.lineValue}>{formatClock(s.totalTimeMs / 1000)}</Text>
          </View>
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{t.exercises.avgTime}</Text>
            <Text style={styles.lineValue}>{formatClock(s.avgTimeMs / 1000)}</Text>
          </View>
          {slowestIndex > 0 ? (
            <View style={styles.line}>
              <Text style={styles.lineLabel}>{t.exercises.slowest}</Text>
              <Text style={styles.lineValue}>
                {t.exercises.question} {slowestIndex}
              </Text>
            </View>
          ) : null}
        </Collapsible>

        {done.added > 0 ? (
          <Card style={{ marginTop: spacing.md }} onPress={() => router.push('/notebook')}>
            <View style={styles.revHead}>
              <IconTile icon="journal" tone="success" size={40} />
              <Text style={styles.revNum}>
                +{done.added} {t.exercises.addedToNotebook}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </View>
          </Card>
        ) : null}

        <SectionTitle>{t.exercises.reviewTitle}</SectionTitle>
        {questions.map((q, i) => {
          const e = done.entries[i];
          const isOpen = open === q.id;
          const tone: Tone = e.status === 'correct' ? 'success' : e.status === 'partial' ? 'warning' : e.status === 'wrong' ? 'brand' : 'primary';
          const icon: React.ComponentProps<typeof Ionicons>['name'] =
            e.status === 'correct' ? 'checkmark' : e.status === 'partial' ? 'remove' : e.status === 'wrong' ? 'close' : 'play-skip-forward';
          return (
            <Card key={q.id} style={styles.rev} onPress={() => setOpen(isOpen ? null : q.id)}>
              <View style={styles.revHead}>
                <IconTile icon={icon} tone={tone} size={32} />
                <Text style={styles.revNum}>
                  {t.exercises.question} {i + 1}
                </Text>
                <Text style={styles.revTime}>{e.skipped ? t.exercises.skippedLabel : formatClock(e.timeMs / 1000)}</Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} style={{ marginStart: 8 }} />
              </View>
              {isOpen ? (
                <View style={styles.revBody}>
                  <RichText source={q.statement} />
                  <SolutionBlock q={q} />
                  <ReportButton questionId={q.id} />
                </View>
              ) : null}
            </Card>
          );
        })}

        <View style={styles.actions}>
          <Button
            label={t.exercises.again}
            icon="refresh"
            variant="brand"
            fullWidth
            onPress={() => router.replace({ pathname: '/exercises/session', params: { ...params, r: String(Date.now()) } })}
          />
          <View style={styles.space} />
          <Button label={t.exercises.changeSettings} variant="secondary" fullWidth onPress={() => router.back()} />
        </View>
        <Confetti active={s.percent >= 80} />
      </Screen>
    );
  }

  // ---------- Séance en cours ----------
  const current = questions[index];
  const ratio = durationSec.current > 0 ? left / durationSec.current : 1;
  const urgent = timed && ratio <= 0.2;

  return (
    <Screen>
      {header}

      {timed ? (
        <View style={styles.timerBox}>
          <View style={styles.timerRow}>
            <Text style={styles.timerLabel}>{t.exercises.timeLeft}</Text>
            <Text style={[styles.timerText, { color: urgent ? colors.brand : colors.primary }]}>{formatClock(left)}</Text>
          </View>
          <ProgressBar value={ratio} height={8} color={urgent ? colors.brand : colors.brand} />
        </View>
      ) : null}

      <View style={styles.progressRow}>
        <ProgressBar value={index / questions.length} height={6} color={colors.success} />
      </View>

      <QuestionCard
        key={`${params.r}-${current.id}`}
        question={current}
        position={`${t.exercises.question} ${index + 1} / ${questions.length}`}
        instant={!timed}
        onResult={(outcome) => onResult(current, outcome)}
        onNext={advance}
        onSkip={() => skip(current)}
        nextLabel={index + 1 >= questions.length ? t.study.finish : t.study.nextQuestion}
      />
    </Screen>
  );
}
