import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton, IconTile } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import {
  abandonSession, finalizeSession, isSessionFinished, loadMockSession, resumeSession, startPaper, type MockSessionState,
} from '../../features/mock/repository';
import { remainingSecFor, formatHms } from '../../features/mock/timer';
import { durationLabel } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  title: { color: colors.text, fontSize: font.subtitle, fontWeight: '900' },
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  body: { flex: 1, marginStart: spacing.md },
  name: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  meta: { color: colors.muted, fontSize: font.small, marginTop: 2 },
  card: { marginBottom: spacing.sm },
  actions: { marginTop: spacing.md },
  note: { color: colors.warning, fontSize: font.small, fontWeight: '700', marginTop: spacing.md },
}));

export default function MockRun() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const { session } = useLocalSearchParams<{ session?: string }>();
  const [state, setState] = useState<MockSessionState | null | undefined>(undefined);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now());

  // Reprise après interruption : les épreuves dont le temps est écoulé sont corrigées, la séance se clôt si tout est passé.
  const load = useCallback(async () => {
    if (!db || !session) return;
    try {
      const r = await resumeSession(db, session);
      if (r.expired.length > 0) setNotice(c.expiredNotice);
      const s = await loadMockSession(db, session, lang);
      if (s && s.status === 'submitted') {
        router.replace({ pathname: '/mock/result', params: { session } });
        return;
      }
      setState(s);
    } catch {
      setState(null);
    }
  }, [db, session, lang, router, c.expiredNotice]);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load]),
  );
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const header = <ScreenHeader title={c.sessionTitle} onBack={() => router.replace('/mock')} backLabel={t.common.back} />;
  if (state === undefined) {
    return (
      <Screen>
        {header}
        <Skeleton height={80} radiusSize={16} style={{ marginBottom: 10 }} />
        <Skeleton height={80} radiusSize={16} />
      </Screen>
    );
  }
  if (state === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={() => load()} />
      </Screen>
    );
  }

  const running = state.papers.find((p) => p.status === 'running');
  const closed = state.status !== 'in_progress';

  const go = async (paperId: string) => {
    if (!db) return;
    try {
      await startPaper(db, state.id, paperId);
      router.push({ pathname: '/mock/paper', params: { session: state.id, paper: paperId } });
    } catch {
      setNotice(c.errStart);
    }
  };
  const confirmStart = (paperId: string, minutes: number) =>
    Alert.alert(c.startPaperTitle, state.mode === 'strict' ? c.startPaperStrict.replace('{d}', durationLabel(minutes)) : c.startPaperTraining.replace('{d}', durationLabel(minutes)), [
      { text: t.common.cancel, style: 'cancel' },
      { text: c.begin, onPress: () => go(paperId) },
    ]);

  const finish = async () => {
    if (!db) return;
    try {
      if (await isSessionFinished(db, state.id)) {
        await finalizeSession(db, state.id);
        router.replace({ pathname: '/mock/result', params: { session: state.id } });
      } else {
        Alert.alert(c.finishEarlyTitle, c.finishEarlyBody, [
          { text: t.common.cancel, style: 'cancel' },
          {
            text: c.finishEarly,
            style: 'destructive',
            onPress: async () => {
              await db.runAsync("UPDATE d1_mock_papers SET status = 'skipped' WHERE session_id = ? AND status = 'pending'", [state.id]);
              await finalizeSession(db, state.id);
              router.replace({ pathname: '/mock/result', params: { session: state.id } });
            },
          },
        ]);
      }
    } catch {
      setNotice(c.errFinish);
    }
  };
  const abandon = () =>
    Alert.alert(c.abandonTitle, c.abandonBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: c.abandon,
        style: 'destructive',
        onPress: async () => {
          if (db) await abandonSession(db, state.id).catch(() => undefined);
          router.replace('/mock');
        },
      },
    ]);

  const anyPlayed = state.papers.some((p) => p.status === 'done' || p.status === 'expired');

  return (
    <Screen>
      {header}
      <FadeIn>
        <Text style={styles.title}>{state.examName}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
          <Pill label={state.mode === 'strict' ? c.modeStrict : c.modeTraining} tone={state.mode === 'strict' ? 'danger' : 'primary'} icon={state.mode === 'strict' ? 'lock-closed' : 'school'} />
          <Pill label={state.size === 'short' ? c.sizeShort : c.sizeFull} tone="primary" />
        </View>
        <Text style={styles.hint}>{c.sessionHint}</Text>
      </FadeIn>
      {notice ? <Text style={styles.note}>{notice}</Text> : null}

      <SectionTitle>{c.papersTitle}</SectionTitle>
      {state.papers.map((p, i) => {
        const left = p.timer ? remainingSecFor(p.timer, now) : p.durationSec;
        const tone = p.status === 'running' ? 'brand' : p.status === 'done' || p.status === 'expired' ? 'success' : p.status === 'skipped' ? 'warning' : 'primary';
        const icon = p.status === 'running' ? 'hourglass' : p.status === 'done' ? 'checkmark' : p.status === 'expired' ? 'alarm' : p.status === 'skipped' ? 'remove' : 'document-text-outline';
        return (
          <FadeIn key={p.paperId} delay={i * 50}>
            <Card style={styles.card}>
              <View style={styles.row}>
                <IconTile icon={icon} tone={tone} size={42} />
                <View style={styles.body}>
                  <Text style={styles.name}>{p.name}</Text>
                  <Text style={styles.meta}>
                    {durationLabel(Math.round(p.durationSec / 60))} · {p.questionIds.length} {c.questionsShort} · {c.coefficient} {p.spec.coefficient}
                  </Text>
                  {p.status === 'running' ? <Text style={[styles.meta, { color: colors.brand, fontWeight: '800' }]}>{c.timeLeft} {formatHms(left)}</Text> : null}
                  {p.status === 'skipped' ? <Text style={styles.meta}>{c.skippedNoQuestions}</Text> : null}
                  {p.result ? (
                    <Text style={[styles.meta, { color: colors.text, fontWeight: '800' }]}>
                      {p.result.grade} / {p.result.maxScore}
                      {p.status === 'expired' ? ` · ${c.timeUp}` : ''}
                    </Text>
                  ) : null}
                </View>
                {p.status === 'pending' && !closed ? (
                  <Button label={c.start} variant="primary" disabled={Boolean(running)} onPress={() => confirmStart(p.paperId, Math.round(p.durationSec / 60))} />
                ) : null}
                {p.status === 'running' ? (
                  <Button label={c.continue} variant="brand" onPress={() => router.push({ pathname: '/mock/paper', params: { session: state.id, paper: p.paperId } })} />
                ) : null}
              </View>
            </Card>
          </FadeIn>
        );
      })}
      {running ? <Text style={styles.note}>{c.oneAtATime}</Text> : null}

      {!closed ? (
        <View style={styles.actions}>
          <Button label={c.seeResult} icon="trophy" variant="brand" fullWidth disabled={!anyPlayed || Boolean(running)} onPress={finish} />
          <View style={{ height: spacing.sm }} />
          <Button label={c.abandon} variant="ghost" fullWidth onPress={abandon} />
        </View>
      ) : (
        <Text style={styles.hint}>{c.sessionClosed}</Text>
      )}
    </Screen>
  );
}
