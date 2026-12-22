import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, IconTile, ListItem, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { listMockSessions, listRemedial, setRemedialDone, type MockHistoryItem, type RemedialRow } from '../../features/mock/repository';
import { loadTopicNames } from '../../features/practice/repository';
import { fmtDate } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  body: { flex: 1, marginStart: spacing.md },
  name: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  meta: { color: colors.muted, fontSize: font.small, marginTop: 2 },
  card: { marginBottom: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
}));

// « Après l'épreuve » côté entraînement : bilans passés et plan de rattrapage à cocher.
export default function MockAfter() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const [sessions, setSessions] = useState<MockHistoryItem[] | null>(null);
  const [plan, setPlan] = useState<RemedialRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listMockSessions(db, lang, 30), listRemedial(db)])
      .then(async ([s, p]) => {
        setSessions(s.filter((x) => x.status === 'submitted'));
        setPlan(p);
        setNames(await loadTopicNames(db, [...new Set(p.map((r) => r.topicId))], lang));
      })
      .catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const toggle = async (r: RemedialRow, done: boolean) => {
    if (!db) return;
    await setRemedialDone(db, r.id, done).catch(() => undefined);
    setPlan((p) => p.map((x) => (x.id === r.id ? { ...x, status: done ? 'done' : 'todo' } : x)));
  };

  const header = <ScreenHeader title={c.afterTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      </Screen>
    );
  }
  if (!sessions) {
    return (
      <Screen>
        {header}
        <Skeleton height={70} radiusSize={16} style={{ marginBottom: 10 }} />
        <Skeleton height={70} radiusSize={16} />
      </Screen>
    );
  }

  const todo = plan.filter((p) => p.status === 'todo');
  return (
    <Screen>
      {header}
      <Text style={styles.hint}>{c.afterIntro}</Text>

      <SectionTitle>{c.remedialTitle}</SectionTitle>
      {plan.length === 0 ? (
        <StateView kind="empty" title={c.remedialEmpty} body={c.remedialEmptyBody} />
      ) : (
        plan.map((r, i) => (
          <FadeIn key={r.id} delay={i * 40}>
            <Card style={styles.card}>
              <View style={styles.row}>
                <IconTile icon={r.status === 'done' ? 'checkmark' : 'flag'} tone={r.status === 'done' ? 'success' : 'brand'} size={40} />
                <View style={styles.body}>
                  <Text style={styles.name}>{names[r.topicId] ?? r.topicId}</Text>
                  <Text style={styles.meta}>
                    {r.minutes} min · +{r.gain} {c.pointsOnAverage}
                  </Text>
                </View>
              </View>
              <View style={{ marginTop: spacing.sm }}>
                <Toggle value={r.status === 'done'} onChange={(v) => toggle(r, v)} label={c.markDone} />
              </View>
              <View style={styles.actions}>
                <Button label={c.stepQuiz} variant="secondary" icon="flash" onPress={() => router.push({ pathname: '/exercises/session', params: { topic: r.topicId, count: '10' } })} />
                <Button label={c.stepErrors} variant="ghost" icon="journal" onPress={() => router.push('/notebook')} />
              </View>
            </Card>
          </FadeIn>
        ))
      )}
      {todo.length > 0 ? <Text style={styles.hint}>{c.remedialLeft.replace('{n}', String(todo.length))}</Text> : null}

      <SectionTitle>{c.historyTitle}</SectionTitle>
      {sessions.length === 0 ? (
        <StateView kind="empty" title={c.historyEmpty} actionLabel={c.mockTitle} onAction={() => router.push('/mock')} />
      ) : (
        sessions.map((s, i) => (
          <ListItem
            key={s.id}
            index={i}
            title={s.examName}
            subtitle={fmtDate(s.finishedAt ?? s.createdAt, lang)}
            icon="analytics-outline"
            tone="success"
            right={<Text style={{ fontWeight: '900', fontSize: font.body }}>{s.average}/20</Text>}
            onPress={() => router.push({ pathname: '/mock/result', params: { session: s.id } })}
          />
        ))
      )}
    </Screen>
  );
}
