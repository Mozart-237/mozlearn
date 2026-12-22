import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Chip, IconTile, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import { FadeIn, PressableScale } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import {
  EMPTY_FILTERS,
  countPracticeQuestions,
  listRecentAttempts,
  loadPracticeOptions,
  type AttemptSummary,
  type PracticeFilters,
  type PracticeOptions,
} from '../../features/practice/repository';
import { COUNT_CHOICES, formatClock, type DifficultyBand } from '../../features/practice/session';
import { elevation, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type Scope = 'all' | 'topic' | 'exam';

const useStyles = makeStyles((colors, mode) => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '800', marginTop: spacing.lg, marginBottom: spacing.sm },
  note: { color: colors.faint, fontSize: font.caption, marginTop: 2, lineHeight: 17 },
  modes: { flexDirection: 'row', gap: spacing.md },
  mode: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    ...elevation(colors, mode, 1),
  },
  modeOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  modeTitle: { color: colors.text, fontSize: font.body, fontWeight: '900', marginTop: spacing.md },
  modeHint: { color: colors.muted, fontSize: font.caption, marginTop: 2, lineHeight: 17 },
  availableRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.md },
  warn: { color: colors.warning, fontSize: font.small, marginBottom: spacing.md, lineHeight: 20 },
  recentScore: { color: colors.primary, fontSize: font.body, fontWeight: '900' },
  demo: { color: colors.faint, fontSize: font.caption, marginTop: spacing.md },
}));

export default function ExercisesSetup() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [options, setOptions] = useState<PracticeOptions | null>(null);
  const [recent, setRecent] = useState<AttemptSummary[]>([]);
  const [failed, setFailed] = useState(false);

  const [scope, setScope] = useState<Scope>('all');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [examId, setExamId] = useState<string | null>(null);
  const [band, setBand] = useState<DifficultyBand>('all');
  const [minFrequency, setMinFrequency] = useState(0);
  const [count, setCount] = useState<number>(10);
  const [timed, setTimed] = useState(false);
  const [available, setAvailable] = useState<number | null>(null);

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    loadPracticeOptions(db, lang)
      .then(setOptions)
      .catch(() => setFailed(true));
    listRecentAttempts(db, 5)
      .then(setRecent)
      .catch(() => undefined);
  }, [db, lang]);

  useFocusEffect(load);

  const filters = useMemo<PracticeFilters>(
    () => ({
      ...EMPTY_FILTERS,
      subjectId: scope === 'topic' ? subjectId : null,
      topicId: scope === 'topic' ? topicId : null,
      examId: scope === 'exam' ? examId : null,
      band,
      minFrequency,
    }),
    [scope, subjectId, topicId, examId, band, minFrequency],
  );

  useEffect(() => {
    if (!db) return;
    let off = false;
    countPracticeQuestions(db, filters)
      .then((n) => !off && setAvailable(n))
      .catch(() => !off && setAvailable(0));
    return () => {
      off = true;
    };
  }, [db, filters]);

  const subject = options?.subjects.find((s) => s.id === subjectId) ?? null;
  const needsChoice = (scope === 'topic' && !subjectId) || (scope === 'exam' && !examId);
  const canStart = !needsChoice && (available ?? 0) > 0;
  const usedCount = Math.min(count, available ?? count);

  const start = () => {
    router.push({
      pathname: '/exercises/session',
      params: {
        subject: filters.subjectId ?? '',
        topic: filters.topicId ?? '',
        exam: filters.examId ?? '',
        band,
        freq: String(minFrequency),
        count: String(usedCount),
        timed: timed ? '1' : '0',
        r: String(Date.now()),
      },
    });
  };

  const header = (
    <ScreenHeader title={t.exercises.title} subtitle={t.exercises.intro} onBack={() => router.back()} backLabel={t.common.back} />
  );

  if (failed) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      </Screen>
    );
  }
  if (!options) {
    return (
      <Screen>
        {header}
        <Skeleton height={60} radiusSize={16} style={{ marginBottom: 12 }} />
        <Skeleton height={140} radiusSize={20} />
      </Screen>
    );
  }

  const bands: { id: DifficultyBand; label: string }[] = [
    { id: 'all', label: t.exercises.bandAll },
    { id: 'easy', label: t.exercises.bandEasy },
    { id: 'medium', label: t.exercises.bandMedium },
    { id: 'hard', label: t.exercises.bandHard },
  ];
  const freqs = [
    { id: 0, label: t.exercises.freqAll },
    { id: 2, label: t.exercises.freqOften },
    { id: 3, label: t.exercises.freqVery },
  ];

  return (
    <Screen>
      {header}

      <SectionTitle>{t.exercises.scope}</SectionTitle>
      <View style={styles.chips}>
        <Chip label={t.exercises.scopeAll} icon="shuffle" selected={scope === 'all'} onPress={() => setScope('all')} />
        <Chip label={t.exercises.scopeTopic} icon="book" selected={scope === 'topic'} onPress={() => setScope('topic')} />
        <Chip label={t.exercises.scopeExam} icon="ribbon" selected={scope === 'exam'} onPress={() => setScope('exam')} />
      </View>

      {scope === 'topic' ? (
        <FadeIn distance={8}>
          <Text style={styles.label}>{t.exercises.subject}</Text>
          <View style={styles.chips}>
            {options.subjects.map((s) => (
              <Chip
                key={s.id}
                label={s.name}
                selected={subjectId === s.id}
                onPress={() => {
                  setSubjectId(s.id);
                  setTopicId(null);
                }}
              />
            ))}
          </View>
          {subject ? (
            <>
              <Text style={styles.label}>{t.exercises.topic}</Text>
              <View style={styles.chips}>
                <Chip label={t.exercises.bandAll} selected={topicId === null} onPress={() => setTopicId(null)} />
                {subject.topics.map((tp) => (
                  <Chip key={tp.id} label={`${tp.name} (${tp.count})`} selected={topicId === tp.id} onPress={() => setTopicId(tp.id)} />
                ))}
              </View>
            </>
          ) : null}
        </FadeIn>
      ) : null}

      {scope === 'exam' ? (
        <FadeIn distance={8}>
          <Text style={styles.label}>{t.exercises.exam}</Text>
          {options.exams.length === 0 ? (
            <StateView kind="empty" title={t.study.noAnnales} />
          ) : (
            <View style={styles.chips}>
              {options.exams.map((e) => (
                <Chip
                  key={e.id}
                  label={`${e.isExample ? '[Ex.] ' : ''}${e.name} (${e.count})`}
                  selected={examId === e.id}
                  onPress={() => setExamId(e.id)}
                />
              ))}
            </View>
          )}
        </FadeIn>
      ) : null}

      <Text style={styles.label}>{t.exercises.difficulty}</Text>
      <View style={styles.chips}>
        {bands.map((b) => (
          <Chip key={b.id} label={b.label} selected={band === b.id} onPress={() => setBand(b.id)} />
        ))}
      </View>

      <Text style={styles.label}>{t.exercises.frequency}</Text>
      <View style={styles.chips}>
        {freqs.map((f) => (
          <Chip key={f.id} label={f.label} selected={minFrequency === f.id} onPress={() => setMinFrequency(f.id)} />
        ))}
      </View>
      <Text style={styles.note}>{t.exercises.freqNote}</Text>

      <Text style={styles.label}>{t.exercises.count}</Text>
      <View style={styles.chips}>
        {COUNT_CHOICES.map((n) => (
          <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />
        ))}
      </View>

      <Text style={styles.label}>{t.exercises.mode}</Text>
      <View style={styles.modes}>
        <PressableScale onPress={() => setTimed(false)} style={[styles.mode, !timed && styles.modeOn]} accessibilityRole="radio" accessibilityState={{ selected: !timed }}>
          <IconTile icon="infinite" tone="success" size={40} />
          <Text style={styles.modeTitle}>{t.exercises.free}</Text>
          <Text style={styles.modeHint}>{t.exercises.freeHint}</Text>
        </PressableScale>
        <PressableScale onPress={() => setTimed(true)} style={[styles.mode, timed && styles.modeOn]} accessibilityRole="radio" accessibilityState={{ selected: timed }}>
          <IconTile icon="stopwatch" tone="brand" size={40} />
          <Text style={styles.modeTitle}>{t.exercises.timed}</Text>
          <Text style={styles.modeHint}>{t.exercises.timedHint}</Text>
        </PressableScale>
      </View>

      <View style={styles.availableRow}>
        <Pill label={`${available ?? '…'} ${t.exercises.available}`} tone={(available ?? 0) > 0 ? 'success' : 'danger'} icon="layers" />
      </View>
      {available === 0 && !needsChoice ? <Text style={styles.warn}>{t.exercises.noneMatch}</Text> : null}
      <Button label={t.exercises.start} icon="play" variant="brand" fullWidth disabled={!canStart} onPress={start} />
      <Text style={styles.demo}>{t.exercises.exampleNote}</Text>

      <SectionTitle>{t.exercises.recent}</SectionTitle>
      {recent.length === 0 ? (
        <Card>
          <Text style={styles.note}>{t.exercises.noRecent}</Text>
        </Card>
      ) : (
        recent.map((a, i) => (
          <ListItem
            key={a.id}
            index={i}
            icon={a.expired ? 'alarm' : 'checkmark-done'}
            tone={a.maxScore > 0 && a.score / a.maxScore >= 0.6 ? 'success' : 'warning'}
            title={`${a.score} / ${a.maxScore} ${t.exercises.points}`}
            subtitle={`${new Date(a.finishedAt).toLocaleDateString(lang)} · ${formatClock(a.durationSec)}`}
          />
        ))
      )}
    </Screen>
  );
}
