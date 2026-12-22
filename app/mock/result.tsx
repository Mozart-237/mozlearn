import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, HeroCard, IconTile, Pill, ProgressBar, SectionTitle, Skeleton, type Tone } from '../../components/ui/Display';
import { Confetti, CountUp, FadeIn } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import RichText from '../../components/content/RichText';
import SolutionBlock from '../../components/content/SolutionBlock';
import ReportButton from '../../components/content/ReportButton';
import { useApp } from '../../state/AppContext';
import { loadMockResult, saveRemedialPlan, type MockResultView, type RemedialRow } from '../../features/mock/repository';
import { formatHms } from '../../features/mock/timer';
import { MIN_LOCAL_COHORT } from '../../features/postexam/analysis';
import { verdictOf } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  tag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  verdict: { color: colors.onHero, fontSize: font.title + 2, fontWeight: '900', marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.md },
  avg: { color: colors.brand, fontSize: 56, fontWeight: '900', letterSpacing: -2, lineHeight: 60 },
  avgOf: { color: colors.onHero, fontSize: font.subtitle, fontWeight: '700', marginStart: spacing.md, marginBottom: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  lineLabel: { color: colors.muted, fontSize: font.small, flex: 1, marginEnd: spacing.sm },
  lineValue: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  text: { color: colors.text, fontSize: font.small, lineHeight: 21 },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  alert: { borderColor: colors.danger, borderWidth: 1.5, marginBottom: spacing.md },
  alertText: { color: colors.danger, fontSize: font.small, fontWeight: '800', marginTop: 4 },
  paperHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  paperName: { color: colors.text, fontSize: font.body, fontWeight: '800', flex: 1, marginEnd: spacing.sm },
  grade: { color: colors.text, fontSize: font.subtitle, fontWeight: '900' },
  gainRow: { marginBottom: spacing.md },
  gainHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gainName: { color: colors.text, fontSize: font.small, fontWeight: '800', flex: 1, marginEnd: spacing.sm },
  gainVal: { color: colors.danger, fontSize: font.small, fontWeight: '900' },
  revHead: { flexDirection: 'row', alignItems: 'center' },
  revNum: { color: colors.text, fontSize: font.body, fontWeight: '800', marginStart: spacing.md, flex: 1 },
  revBody: { marginTop: spacing.md },
  actions: { marginTop: spacing.xl },
}));

export default function MockResult() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const { session } = useLocalSearchParams<{ session?: string }>();
  const [view, setView] = useState<MockResultView | null | undefined>(undefined);
  const [plan, setPlan] = useState<RemedialRow[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !session) return;
    loadMockResult(db, session, lang).then(setView).catch(() => setView(null));
  }, [db, session, lang]);

  const header = <ScreenHeader title={c.resultTitle} onBack={() => router.replace('/mock')} backLabel={t.common.back} />;
  if (view === undefined) {
    return (
      <Screen>
        {header}
        <Skeleton height={170} radiusSize={20} style={{ marginBottom: 14 }} />
        <Skeleton height={90} radiusSize={16} />
      </Screen>
    );
  }
  if (view === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.back} onAction={() => router.replace('/mock')} />
      </Screen>
    );
  }

  const { outcome: o, analysis: a, rank } = view.stored;
  const verdict = verdictOf(o);
  const verdictText = { passed: c.verdictPassed, below: c.verdictBelow, eliminated: c.verdictEliminated, partial: c.verdictPartial }[verdict];
  const nameOf = (id: string) => view.session.papers.find((p) => p.paperId === id)?.name ?? id;
  const topicName = (id: string) => view.topicNames[id] ?? id;
  const maxGain = a.byTopic[0]?.gainOnAverage ?? 1;

  const makePlan = async () => {
    if (!db || !session) return;
    setPlan(await saveRemedialPlan(db, session).catch(() => []));
  };

  return (
    <Screen>
      {header}
      <FadeIn>
        <HeroCard>
          <Text style={styles.tag}>{view.session.examName.toUpperCase()}</Text>
          <Text style={styles.verdict}>{verdictText}</Text>
          <View style={styles.row}>
            <CountUp value={Math.round(o.average * 10) / 10} suffix="" style={styles.avg} />
            <Text style={styles.avgOf}>/ 20 {c.weightedAverage}</Text>
          </View>
          <View style={styles.pills}>
            {!o.complete ? <Pill label={`${c.partialAverage} ${o.coefficientCovered}/${o.coefficientTotal}`} tone="warning" icon="information-circle" /> : null}
            {o.eliminations.length > 0 ? <Pill label={c.eliminated} tone="danger" icon="alert-circle" /> : null}
          </View>
        </HeroCard>
      </FadeIn>

      {o.eliminations.map((e) => (
        <FadeIn key={`${e.paperId}${e.kind}`}>
          <Card style={[styles.alert, { marginTop: spacing.md }]}>
            <Text style={styles.text}>{nameOf(e.paperId)}</Text>
            <Text style={styles.alertText}>
              {e.kind === 'part' ? c.elimPart : e.kind === 'filter' ? c.elimFilter : c.elimPaper} : {e.value} / {e.scale} &lt; {e.threshold}
            </Text>
            {e.kind === 'filter' && o.notCorrectedPaperIds.length > 0 ? <Text style={styles.muted}>{c.notCorrectedNote}</Text> : null}
          </Card>
        </FadeIn>
      ))}
      <Text style={[styles.muted, { marginTop: spacing.md }]}>
        {o.complete ? c.passNote.replace('{m}', String(o.passMark)) : c.incompleteNote}
        {o.unknownThresholdPaperIds.length > 0 ? ` ${c.unknownThresholdNote}` : ''}
      </Text>

      <SectionTitle>{c.perPaper}</SectionTitle>
      {view.session.papers.filter((p) => p.result).map((p) => {
        const r = p.result!;
        return (
          <Card key={p.paperId} style={{ marginBottom: spacing.sm }}>
            <View style={styles.paperHead}>
              <Text style={styles.paperName}>{p.name}</Text>
              <Text style={styles.grade}>
                {r.grade}/{r.maxScore}
              </Text>
            </View>
            <ProgressBar value={r.maxScore > 0 ? r.grade / r.maxScore : 0} height={8} color={r.belowThreshold || r.partEliminated ? colors.danger : colors.success} />
            <Text style={[styles.muted, { marginTop: spacing.sm }]}>
              {c.coefficient} {r.coefficient} · {r.correct} {c.correctShort} · {r.wrong} {c.wrongShort} · {r.blank} {c.blankShort}
              {p.status === 'expired' ? ` · ${c.timeUp}` : ''}
            </Text>
            {r.partGrade !== null && p.spec.part ? (
              <Text style={[styles.muted, { color: r.partEliminated ? colors.danger : colors.muted }]}>
                {c.firstExercise} : {r.partGrade}/{p.spec.part.scale} ({c.threshold} {p.spec.part.threshold})
              </Text>
            ) : null}
          </Card>
        );
      })}

      <SectionTitle>{c.localRankTitle}</SectionTitle>
      <Card>
        {rank.percentile !== null ? (
          <Text style={styles.text}>{c.localRankValue.replace('{p}', String(rank.percentile)).replace('{n}', String(rank.cohortSize))}</Text>
        ) : (
          <Text style={styles.text}>{c.localRankNotEnough.replace('{n}', String(MIN_LOCAL_COHORT))}</Text>
        )}
        {rank.deltaPrevious !== null ? (
          <Text style={styles.muted}>
            {c.deltaPrevious} : {rank.deltaPrevious > 0 ? '+' : ''}
            {rank.deltaPrevious}
          </Text>
        ) : null}
        {rank.best !== null ? <Text style={styles.muted}>{c.bestBefore} : {rank.best}/20</Text> : null}
        <Text style={[styles.muted, { marginTop: spacing.sm }]}>{c.noNationalRank}</Text>
      </Card>

      <SectionTitle>{c.analysisTitle}</SectionTitle>
      <Card>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.avgTimePerQuestion}</Text>
          <Text style={styles.lineValue}>{formatHms(a.avgTimeMs / 1000)}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.skippedQuestions}</Text>
          <Text style={styles.lineValue}>{a.skipped.length}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.overTimeQuestions}</Text>
          <Text style={styles.lineValue}>{a.overTime.length}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.errGap}</Text>
          <Text style={styles.lineValue}>{a.errors.gap}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.errCareless}</Text>
          <Text style={styles.lineValue}>{a.errors.careless + a.errors.hasty}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.errSlow}</Text>
          <Text style={styles.lineValue}>{a.errors.slow}</Text>
        </View>
        {view.events.leaves > 0 ? (
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{c.leavesRecorded}</Text>
            <Text style={styles.lineValue}>{view.events.leaves}</Text>
          </View>
        ) : null}
        {view.events.clockBacks > 0 ? (
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{c.clockBacksRecorded}</Text>
            <Text style={styles.lineValue}>{view.events.clockBacks}</Text>
          </View>
        ) : null}
        <Text style={styles.muted}>{c.errorsHint}</Text>
      </Card>

      <SectionTitle>{c.gainTitle}</SectionTitle>
      {a.byTopic.length === 0 ? (
        <Card>
          <Text style={[styles.text, { color: colors.success }]}>{c.gainNone}</Text>
        </Card>
      ) : (
        <Card>
          <Text style={[styles.muted, { marginBottom: spacing.md }]}>{c.gainHint}</Text>
          {a.byTopic.map((g) => (
            <View key={g.topicId} style={styles.gainRow}>
              <View style={styles.gainHead}>
                <Text style={styles.gainName} numberOfLines={1}>
                  {topicName(g.topicId)}
                </Text>
                <Text style={styles.gainVal}>+{g.gainOnAverage} {c.pointsOnAverage}</Text>
              </View>
              <ProgressBar value={g.gainOnAverage / maxGain} height={8} color={colors.danger} />
            </View>
          ))}
        </Card>
      )}

      <SectionTitle>{c.remedialTitle}</SectionTitle>
      {plan === null ? (
        <Card>
          <Text style={[styles.muted, { marginBottom: spacing.md }]}>{c.remedialIntro}</Text>
          <Button label={c.remedialBuild} icon="construct" variant="brand" fullWidth disabled={a.byTopic.length === 0} onPress={makePlan} />
        </Card>
      ) : plan.length === 0 ? (
        <Card>
          <Text style={styles.muted}>{c.gainNone}</Text>
        </Card>
      ) : (
        plan.map((p, i) => (
          <FadeIn key={p.id} delay={i * 60}>
            <Card style={{ marginBottom: spacing.sm }} onPress={() => router.push('/mock/after')}>
              <View style={styles.revHead}>
                <IconTile icon="flag" tone="success" size={38} />
                <Text style={styles.revNum}>{topicName(p.topicId)}</Text>
                <Text style={styles.lineValue}>{p.minutes} min</Text>
              </View>
              <Text style={[styles.muted, { marginTop: spacing.sm }]}>{p.steps.map((s) => (s === 'lesson' ? c.stepLesson : s === 'quiz' ? c.stepQuiz : c.stepErrors)).join(' · ')}</Text>
            </Card>
          </FadeIn>
        ))
      )}

      <SectionTitle>{c.reviewTitle}</SectionTitle>
      {view.session.papers.filter((p) => p.result).map((p) =>
        p.questionIds.map((qid, i) => {
          const q = view.questions[qid];
          const r = p.result!.questions.find((x) => x.questionId === qid);
          if (!q || !r) return null;
          const key = `${p.paperId}:${qid}`;
          const isOpen = open === key;
          const tone: Tone = r.status === 'correct' ? 'success' : r.status === 'partial' ? 'warning' : r.status === 'wrong' ? 'danger' : 'primary';
          const icon = r.status === 'correct' ? 'checkmark' : r.status === 'partial' ? 'remove' : r.status === 'wrong' ? 'close' : 'play-skip-forward';
          return (
            <Card key={key} style={{ marginBottom: spacing.sm }} onPress={() => setOpen(isOpen ? null : key)}>
              <View style={styles.revHead}>
                <IconTile icon={icon} tone={tone} size={32} />
                <Text style={styles.revNum} numberOfLines={1}>
                  {p.name} · {c.question} {i + 1}
                </Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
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
        }),
      )}

      <View style={styles.actions}>
        <Button label={c.again} icon="refresh" variant="brand" fullWidth onPress={() => router.replace({ pathname: '/mock/setup', params: { exam: view.session.examId } })} />
        <View style={{ height: spacing.sm }} />
        <Button label={c.afterTitle} variant="secondary" fullWidth onPress={() => router.push('/mock/after')} />
      </View>
      <Confetti active={verdict === 'passed'} />
    </Screen>
  );
}
