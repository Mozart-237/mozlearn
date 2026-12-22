import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, HeroCard, Pill, ProgressBar, SectionTitle } from '../../components/ui/Display';
import { Confetti, CountUp, FadeIn, PressableScale } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { saveAptitudeRun } from '../../features/mock/repository';
import { APT_TYPES, aptDurationSec, gradeAptitude, pickAptitude, relationText, sequenceText, type AptItem, type AptResult, type AptType } from '../../features/mock/aptitude';
import { formatHms, remainingSecFor, startTimer, timeLevel } from '../../features/mock/timer';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const useStyles = makeStyles((colors) => ({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  count: { color: colors.muted, fontSize: font.caption, fontWeight: '800' },
  clock: { fontSize: font.title, fontWeight: '900', letterSpacing: 1 },
  prompt: { color: colors.muted, fontSize: font.small, fontWeight: '700', marginBottom: spacing.sm },
  big: { color: colors.text, fontSize: 26, fontWeight: '900', lineHeight: 36, marginBottom: spacing.md },
  rel: { color: colors.text, fontSize: font.subtitle, fontWeight: '800', lineHeight: 30 },
  choice: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm, minHeight: 52 },
  letter: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginEnd: spacing.md },
  letterText: { fontSize: font.small, fontWeight: '900' },
  choiceText: { color: colors.text, fontSize: font.subtitle, fontWeight: '700', flex: 1 },
  tag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroNum: { color: colors.brand, fontSize: 56, fontWeight: '900', letterSpacing: -2, lineHeight: 60 },
  heroSub: { color: colors.onHero, fontSize: font.subtitle, fontWeight: '700', marginStart: spacing.md, marginBottom: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  lineLabel: { color: colors.muted, fontSize: font.small },
  lineValue: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  wrong: { marginBottom: spacing.sm },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));

const display = (expr: string) => expr.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/-/g, ' − ');

type Done = { result: AptResult; expired: boolean; answers: (number | null)[] };

export default function AptitudeRun() {
  const { r } = useLocalSearchParams<{ r?: string }>();
  return <AptitudeRunInner key={r ?? 'first'} />;
}

function AptitudeRunInner() {
  const { styles, colors } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const params = useLocalSearchParams<{ types?: string; count?: string; r?: string }>();

  const types = useMemo(() => (params.types ?? '').split(',').filter((x): x is AptType => (APT_TYPES as string[]).includes(x)), [params.types]);
  const count = Math.min(40, Math.max(1, Number(params.count) || 10));
  const items = useMemo(() => pickAptitude(types, count, Math.floor(Math.random() * 1e9)), [types, count, params.r]); // eslint-disable-line react-hooks/exhaustive-deps
  const durationSec = useMemo(() => aptDurationSec(items), [items]);

  const [timer] = useState(() => startTimer(Date.now(), durationSec, false));
  const [now, setNow] = useState(Date.now());
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null));
  const [done, setDone] = useState<Done | null>(null);
  const times = useRef<number[]>(items.map(() => 0));
  const shownAt = useRef(Date.now());
  const finishing = useRef(false);

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [done]);

  const left = remainingSecFor(timer, now);

  const finish = useCallback(
    async (expired: boolean, finalAnswers: (number | null)[]) => {
      if (finishing.current) return;
      finishing.current = true;
      const result = gradeAptitude(items, finalAnswers, times.current, 0);
      setDone({ result, expired, answers: finalAnswers });
      if (db) {
        await saveAptitudeRun(db, {
          types, startedAt: timer.startedAt, durationSec, total: result.total, correct: result.correct, wrong: result.wrong, blank: result.blank,
          score: result.score, avgTimeMs: result.avgTimeMs, expired, detail: { byType: result.byType, perMinute: result.perMinute },
        }).catch(() => undefined);
      }
    },
    [db, items, types, timer.startedAt, durationSec],
  );

  useEffect(() => {
    if (!done && left <= 0) finish(true, answers).catch(() => undefined);
  }, [left, done, answers, finish]);

  const label: Record<AptType, string> = { sequence: c.aptSequence, logic: c.aptLogic, speed: c.aptSpeed, verbal: c.aptVerbal };
  const header = (
    <ScreenHeader
      title={c.aptTitle}
      onBack={() => {
        if (done || items.length === 0) router.back();
        else Alert.alert(c.leaveTitle, c.aptLeaveBody, [{ text: c.stay, style: 'cancel' }, { text: c.leave, style: 'destructive', onPress: () => router.back() }]);
      }}
      backLabel={t.common.back}
    />
  );

  const promptOf = (it: AptItem): { head: string; body: string[] } => {
    if (it.type === 'sequence') return { head: c.aptSeqPrompt, body: [sequenceText(it)] };
    if (it.type === 'speed') return { head: c.aptSpeedPrompt, body: [`${display(it.expr ?? '')} = ?`] };
    if (it.type === 'logic') return { head: `${c.aptLogicPrompt} ${it.ask === 'max' ? c.aptAskMax : c.aptAskMin}`, body: relationText(it) };
    const w = it.word ?? '';
    const head = it.verbal === 'anagram' ? c.aptAnagram.replace('{w}', w) : it.verbal === 'synonym' ? c.aptSynonym.replace('{w}', w) : it.verbal === 'alpha_first' ? c.aptAlphaFirst : c.aptAlphaLast;
    return { head, body: [] };
  };

  if (items.length === 0) {
    return (
      <Screen>
        {header}
        <StateView kind="empty" title={c.aptNoItems} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  // ---------- Bilan ----------
  if (done) {
    const r = done.result;
    const wrongItems = items.map((it, i) => ({ it, i })).filter(({ it, i }) => done.answers[i] !== it.correct);
    return (
      <Screen>
        {header}
        <FadeIn>
          <HeroCard>
            <Text style={styles.tag}>{c.aptTitle.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.md }}>
              <CountUp value={r.correct} style={styles.heroNum} />
              <Text style={styles.heroSub}>/ {r.total} {c.correctShort}</Text>
            </View>
            {done.expired ? (
              <View style={{ marginTop: spacing.md }}>
                <Pill label={c.timeUp} tone="danger" icon="alarm" />
              </View>
            ) : null}
          </HeroCard>
        </FadeIn>
        <Card style={{ marginTop: spacing.md }}>
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{c.correctShort} / {c.wrongShort} / {c.blankShort}</Text>
            <Text style={styles.lineValue}>{r.correct} / {r.wrong} / {r.blank}</Text>
          </View>
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{c.avgTimePerQuestion}</Text>
            <Text style={styles.lineValue}>{(r.avgTimeMs / 1000).toFixed(1)} s</Text>
          </View>
          {r.perMinute !== null ? (
            <View style={styles.line}>
              <Text style={styles.lineLabel}>{c.aptPerMinute}</Text>
              <Text style={styles.lineValue}>{r.perMinute}</Text>
            </View>
          ) : null}
        </Card>
        <SectionTitle>{c.aptByType}</SectionTitle>
        <Card>
          {APT_TYPES.filter((k) => r.byType[k].total > 0).map((k) => (
            <View key={k} style={{ marginBottom: spacing.md }}>
              <View style={styles.line}>
                <Text style={styles.lineLabel}>{label[k]}</Text>
                <Text style={styles.lineValue}>{r.byType[k].correct} / {r.byType[k].total}</Text>
              </View>
              <ProgressBar value={r.byType[k].correct / r.byType[k].total} height={8} color={colors.success} />
            </View>
          ))}
        </Card>
        {wrongItems.length > 0 ? (
          <>
            <SectionTitle>{c.aptToReview}</SectionTitle>
            {wrongItems.map(({ it, i }) => (
              <Card key={it.id} style={styles.wrong}>
                <Text style={styles.prompt}>{c.question} {i + 1} · {label[it.type]}</Text>
                <Text style={styles.small}>{promptOf(it).head}</Text>
                {promptOf(it).body.map((b) => (
                  <Text key={b} style={styles.rel}>{b}</Text>
                ))}
                <Text style={[styles.lineValue, { color: colors.success, marginTop: spacing.sm }]}>{c.correctAnswer} : {it.choices[it.correct]}</Text>
              </Card>
            ))}
          </>
        ) : null}
        <View style={{ marginTop: spacing.xl }}>
          <Button label={c.again} icon="refresh" variant="brand" fullWidth onPress={() => router.replace({ pathname: '/mock/aptitude-run', params: { ...params, r: String(Date.now()) } })} />
        </View>
        <Confetti active={r.percent >= 80 && !done.expired} />
      </Screen>
    );
  }

  // ---------- Question ----------
  const it = items[index];
  const level = timeLevel(left, durationSec);
  const clockColor = level === 'urgent' ? colors.danger : level === 'warning' ? colors.warning : colors.primary;
  const p = promptOf(it);

  const go = (choice: number | null) => {
    const spent = Date.now() - shownAt.current;
    times.current[index] = (times.current[index] ?? 0) + spent;
    const next = answers.slice();
    next[index] = choice;
    setAnswers(next);
    shownAt.current = Date.now();
    if (index + 1 >= items.length) finish(false, next).catch(() => undefined);
    else setIndex(index + 1);
  };

  return (
    <Screen>
      {header}
      <View style={styles.bar}>
        <Text style={styles.count}>{c.question} {index + 1} / {items.length}</Text>
        <Text style={[styles.clock, { color: clockColor }]} accessibilityLabel={`${c.timeLeft} ${formatHms(left)}`}>{formatHms(left)}</Text>
      </View>
      <ProgressBar value={durationSec > 0 ? left / durationSec : 0} height={8} color={clockColor} style={{ marginBottom: spacing.lg }} />
      <Card>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
          <Pill label={label[it.type]} tone="primary" />
          <Pill label={c.exampleTag} tone="warning" />
        </View>
        <Text style={styles.prompt}>{p.head}</Text>
        {p.body.map((b) => (
          <Text key={b} style={it.type === 'logic' ? styles.rel : styles.big}>{b}</Text>
        ))}
        {it.choices.map((ch, i) => (
          <PressableScale
            key={`${it.id}-${i}`}
            onPress={() => go(i)}
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={`${LETTERS[i] ?? i + 1} : ${ch}`}
            style={[styles.choice, { borderColor: colors.border, backgroundColor: colors.card }]}
          >
            <View style={[styles.letter, { backgroundColor: colors.cardAlt }]}>
              <Text style={[styles.letterText, { color: colors.muted }]}>{LETTERS[i] ?? i + 1}</Text>
            </View>
            <Text style={styles.choiceText}>{ch}</Text>
          </PressableScale>
        ))}
      </Card>
      <Button label={t.exercises.skip} variant="ghost" onPress={() => go(null)} style={{ marginTop: spacing.md }} />
    </Screen>
  );
}
