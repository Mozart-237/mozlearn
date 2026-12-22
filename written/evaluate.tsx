import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, HeroCard, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { deleteEssay, getEssay, listReviewRequests, listRubrics, requestReview, saveUserRubric, selfGradeEssay, type EssayItem, type RubricItem } from '../../features/written/repository';
import { parseOfficialRubric, scoreRubric, toGrade } from '../../features/written/logic';
import { ReviewTransportMock, type ReviewChannel } from '../../features/written/transport';
import RubricForm from '../../features/written/ui/RubricForm';
import { kindLabel } from '../../features/written/ui/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  big: { color: colors.onHero, fontSize: 40, fontWeight: '900' },
  heroBody: { color: colors.onHero, opacity: 0.9, fontSize: font.small, marginTop: spacing.sm },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

const transport = new ReviewTransportMock();

export default function WrittenEvaluate() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d2;
  const router = useRouter();
  const { essay: id } = useLocalSearchParams<{ essay?: string }>();
  const [essay, setEssay] = useState<EssayItem | null>(null);
  const [rubrics, setRubrics] = useState<RubricItem[]>([]);
  const [rubricId, setRubricId] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState(false);
  const [requests, setRequests] = useState<{ id: string; channel: ReviewChannel; status: string }[]>([]);
  const [offText, setOffText] = useState('');
  const [offMax, setOffMax] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!db || !id) { setFailed(true); return; }
    setFailed(false);
    try {
      const e = await getEssay(db, lang, id);
      if (!e) { setFailed(true); return; }
      const r = await listRubrics(db, e.kind);
      setEssay(e); setRubrics(r); setScores(e.scores);
      setRubricId((cur) => cur ?? e.rubricId ?? r[0]?.id ?? null);
      setRequests(await listReviewRequests(db, e.id));
    } catch { setFailed(true); }
  }, [db, lang, id]);
  useEffect(() => { load(); }, [load]);

  const rubric = useMemo(() => rubrics.find((r) => r.id === rubricId) ?? rubrics[0] ?? null, [rubrics, rubricId]);
  const header = <ScreenHeader title={c.evalTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!essay || !rubric) return (<Screen>{header}<Skeleton height={120} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={200} radiusSize={16} /></Screen>);

  const pct = scoreRubric(rubric.criteria, scores);
  const grade = pct != null ? toGrade(pct, rubric.maxScore) : null;
  const save = async () => {
    if (!db) return;
    try { await selfGradeEssay(db, essay.id, rubric, scores); setMsg(c.saved); load(); } catch { Alert.alert(c.evalIncomplete); }
  };
  const addOfficial = async () => {
    if (!db) return;
    try {
      const lines = offText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const [label, w] = l.split(';');
        return { label: (label ?? '').trim(), weight: parseFloat((w ?? '').replace(',', '.')) };
      });
      const parsed = parseOfficialRubric({ maxScore: parseFloat(offMax.replace(',', '.')), criteria: lines });
      const nid = await saveUserRubric(db, essay.kind, kindLabel(c, essay.kind), parsed.criteria, parsed.maxScore);
      setOffText(''); setOffMax(''); setScores({}); setRubricId(nid); await load();
    } catch { Alert.alert(c.officialInvalid); }
  };
  const ask = async (ch: ReviewChannel) => {
    if (!db) return;
    try { await requestReview(db, transport, essay, ch); setRequests(await listReviewRequests(db, essay.id)); setMsg(c.reviewSim); } catch { Alert.alert(c.reviewNeedsSubmit); }
  };
  const remove = async () => { if (db) { await deleteEssay(db, essay.id); router.replace('/written'); } };

  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{essay.title} · {kindLabel(c, essay.kind)} · {essay.wordCount} {c.words}</Text>
      {pct != null ? (
        <HeroCard>
          <Text style={styles.big}>{pct} %</Text>
          <Text style={styles.heroBody}>{c.result}{grade != null && rubric.maxScore ? ` · ${c.gradeOn} : ${grade} / ${rubric.maxScore}` : ''}</Text>
        </HeroCard>
      ) : null}
      <Text style={[styles.muted, styles.gap]}>{c.evalIntro}</Text>
      <SectionTitle>{c.rubricChoice}</SectionTitle>
      <View style={styles.row}>
        {rubrics.map((r) => <Chip key={r.id} label={r.source === 'generic' ? c.genericRubric.split(' — ')[0] : `${r.name} · ${r.maxScore}`} selected={r.id === rubric.id} onPress={() => { setRubricId(r.id); setScores({}); }} />)}
      </View>
      <RubricForm c={c} criteria={rubric.criteria} scores={scores} onChange={setScores} generic={rubric.source === 'generic'} />
      <ProgressBar value={pct != null ? pct / 100 : 0} />
      <View style={{ height: spacing.md }} />
      <Button label={c.evalSave} icon="save-outline" disabled={pct == null} onPress={save} />
      {pct == null ? <Text style={styles.muted}>{c.evalIncomplete}</Text> : null}
      {msg ? <Text style={styles.muted}>{msg}</Text> : null}

      <Card style={styles.gap}>
        <SectionTitle>{c.officialTitle}</SectionTitle>
        <Text style={styles.muted}>{c.officialBody}</Text>
        <Input label={c.officialLines} value={offText} onChangeText={setOffText} multiline />
        <Input label={c.officialMax} value={offMax} onChangeText={setOffMax} keyboardType="decimal-pad" />
        <Button label={c.officialSave} variant="secondary" onPress={addOfficial} />
      </Card>

      <Card style={styles.gap}>
        <SectionTitle>{c.reviewTitle}</SectionTitle>
        <View style={styles.row}><Pill label={c.simulation} tone="warning" icon="flask-outline" /></View>
        <Text style={styles.muted}>{c.reviewBody}</Text>
        <View style={styles.row}>
          <Button label={c.reviewTutor} variant="secondary" icon="school-outline" onPress={() => ask('tutor')} />
          <Button label={c.reviewPeer} variant="secondary" icon="people-outline" onPress={() => ask('peer')} />
        </View>
        {requests.map((r) => <Text key={r.id} style={styles.muted}>{r.channel === 'tutor' ? c.reviewTutor : c.reviewPeer} · {c.simulation}</Text>)}
      </Card>
      <View style={{ height: spacing.lg }} />
      <Button label={c.deleteDraft} variant="ghost" icon="trash-outline" onPress={remove} />
    </Screen>
  );
}
