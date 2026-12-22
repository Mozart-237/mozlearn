import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, HeroCard, IconTile, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import { findOpenSession, listMockExams, listMockSessions, type MockExamItem, type MockHistoryItem } from '../../features/mock/repository';
import { MockSessionTransportSimulation } from '../../features/mock/transport';
import { durationLabel, fmtDate } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  tag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: colors.onHero, fontSize: font.title, fontWeight: '900', marginTop: spacing.sm },
  heroBody: { color: colors.onHero, opacity: 0.9, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm },
  note: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  resume: { marginTop: spacing.lg },
}));

export default function MockHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const [exams, setExams] = useState<MockExamItem[] | null>(null);
  const [history, setHistory] = useState<MockHistoryItem[]>([]);
  const [open, setOpen] = useState<{ id: string; examId: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listMockExams(db, lang), listMockSessions(db, lang, 8), findOpenSession(db)])
      .then(([e, h, o]) => {
        setExams(e);
        setHistory(h);
        setOpen(o);
      })
      .catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const header = <ScreenHeader title={c.mockTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      </Screen>
    );
  }
  if (!exams) {
    return (
      <Screen>
        {header}
        <Skeleton height={140} radiusSize={20} style={{ marginBottom: 14 }} />
        <Skeleton height={64} radiusSize={16} style={{ marginBottom: 10 }} />
        <Skeleton height={64} radiusSize={16} />
      </Screen>
    );
  }

  const sim = new MockSessionTransportSimulation();
  return (
    <Screen>
      {header}
      <FadeIn>
        <HeroCard>
          <Text style={styles.tag}>{c.mockTag}</Text>
          <Text style={styles.heroTitle}>{c.mockHeroTitle}</Text>
          <Text style={styles.heroBody}>{c.mockHeroBody}</Text>
        </HeroCard>
      </FadeIn>

      {open ? (
        <Card style={styles.resume} onPress={() => router.push({ pathname: '/mock/run', params: { session: open.id } })} accessibilityLabel={c.resumeSession}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconTile icon="play-circle" tone="brand" size={44} />
            <View style={{ flex: 1, marginStart: spacing.md }}>
              <Text style={{ fontWeight: '800', fontSize: font.body }}>{c.resumeSession}</Text>
              <Text style={styles.note}>{c.resumeSessionSub}</Text>
            </View>
          </View>
        </Card>
      ) : null}

      <SectionTitle>{c.chooseExam}</SectionTitle>
      {exams.length === 0 ? (
        <StateView kind="empty" title={c.noExams} body={c.noExamsBody} />
      ) : (
        exams.map((e, i) => (
          <ListItem
            key={e.examId}
            index={i}
            title={e.name}
            subtitle={
              e.playable > 0
                ? `${e.papers.length} ${c.papersCount} · ${e.playable} ${c.simulable}`
                : c.noQuestionsYet
            }
            icon="timer-outline"
            tone={e.playable > 0 ? 'primary' : 'warning'}
            onPress={e.playable > 0 ? () => router.push({ pathname: '/mock/setup', params: { exam: e.examId } }) : undefined}
            right={e.isExample ? <Pill label={c.exampleTag} tone="warning" /> : undefined}
          />
        ))
      )}

      <SectionTitle>{c.moreTools}</SectionTitle>
      <ListItem index={0} title={c.aptTitle} subtitle={c.aptSub} icon="flash-outline" tone="brand" onPress={() => router.push('/mock/aptitude')} />
      <ListItem index={1} title={c.afterTitle} subtitle={c.afterSub} icon="analytics-outline" tone="success" onPress={() => router.push('/mock/after')} />
      <ListItem index={2} title={c.qbankTitle} subtitle={c.qbankSub} icon="library-outline" onPress={() => router.push('/qbank')} />

      <SectionTitle>{c.nationalTitle}</SectionTitle>
      <Card>
        <Text style={styles.note}>{sim.simulated ? c.nationalUnavailable : ''}</Text>
        <View style={styles.row}>
          <Pill label={c.needsServer} tone="warning" icon="cloud-offline-outline" />
        </View>
      </Card>

      <SectionTitle>{c.historyTitle}</SectionTitle>
      {history.length === 0 ? (
        <Card>
          <Text style={styles.note}>{c.historyEmpty}</Text>
        </Card>
      ) : (
        history.map((h, i) => (
          <ListItem
            key={h.id}
            index={i}
            title={h.examName}
            subtitle={`${fmtDate(h.createdAt, lang)} · ${h.status === 'submitted' ? c.statusDone : h.status === 'abandoned' ? c.statusAbandoned : c.statusRunning}`}
            icon={h.status === 'submitted' ? 'checkmark-done-outline' : h.status === 'abandoned' ? 'close-circle-outline' : 'time-outline'}
            tone={h.status === 'submitted' ? 'success' : h.status === 'abandoned' ? 'danger' : 'warning'}
            right={h.average !== null ? <Text style={{ fontWeight: '900', fontSize: font.body }}>{h.average}/20</Text> : undefined}
            onPress={() => router.push({ pathname: h.status === 'submitted' ? '/mock/result' : '/mock/run', params: { session: h.id } })}
          />
        ))
      )}
    </Screen>
  );
}
