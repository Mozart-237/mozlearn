import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, HeroCard, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { getPrompt, listRubrics, saveOralSession, type PromptItem, type RubricItem } from '../../features/written/repository';
import { formatClock, scoreRubric } from '../../features/written/logic';
import { oralPhase } from '../../features/oral/logic';
import { RecorderUnavailable } from '../../features/oral/recorder';
import RubricForm from '../../features/written/ui/RubricForm';
import { kindLabel } from '../../features/written/ui/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  clock: { color: colors.onHero, fontSize: 48, fontWeight: '900' },
  phase: { color: colors.onHero, opacity: 0.9, fontSize: font.body, fontWeight: '700', marginTop: spacing.sm },
  statement: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

const recorder = new RecorderUnavailable();

export default function OralSession() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d2;
  const router = useRouter();
  const { prompt: pid } = useLocalSearchParams<{ prompt?: string }>();
  const [prompt, setPrompt] = useState<PromptItem | null>(null);
  const [rubric, setRubric] = useState<RubricItem | null>(null);
  const [failed, setFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [done, setDone] = useState(false);
  const saving = useRef(false);

  const load = useCallback(async () => {
    if (!db || !pid) { setFailed(true); return; }
    setFailed(false);
    try {
      const p = await getPrompt(db, lang, pid);
      if (!p) { setFailed(true); return; }
      const r = await listRubrics(db, p.kind);
      setPrompt(p); setRubric(r[0] ?? null);
    } catch { setFailed(true); }
  }, [db, lang, pid]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!running) return;
    const h = setInterval(() => setElapsed((x) => x + 1), 1000);
    return () => clearInterval(h);
  }, [running]);

  const header = <ScreenHeader title={prompt ? kindLabel(c, prompt.kind) : c.oralTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!prompt || !rubric) return (<Screen>{header}<Skeleton height={160} radiusSize={20} style={{ marginBottom: 12 }} /><Skeleton height={100} radiusSize={16} /></Screen>);

  const ph = oralPhase(prompt.prepSec, prompt.speakSec, elapsed);
  const label = ph.phase === 'prep' ? c.phasePrep : ph.phase === 'speak' ? c.phaseSpeak : c.phaseOver;
  const pct = scoreRubric(rubric.criteria, scores);
  const save = async () => {
    if (!db || saving.current) return;
    saving.current = true;
    try { await saveOralSession(db, { promptId: prompt.id, kind: prompt.kind, prepSec: prompt.prepSec, speakSec: prompt.speakSec, elapsedSec: elapsed, rubric, scores, notes }); setDone(true); }
    catch { Alert.alert(c.evalIncomplete); saving.current = false; }
  };

  return (
    <Screen>
      {header}
      <Card><Text style={styles.statement}>{prompt.title}</Text><Text style={styles.muted}>{prompt.statement}</Text></Card>
      <View style={styles.gap}>
        <HeroCard>
          <Text style={styles.clock} accessibilityLabel={label}>{formatClock(running || elapsed ? ph.remaining : prompt.prepSec + prompt.speakSec)}</Text>
          <Text style={styles.phase}>{finished ? c.phaseOver : running || elapsed ? label : `${c.prep} ${formatClock(prompt.prepSec)} · ${c.speak} ${formatClock(prompt.speakSec)}`}</Text>
        </HeroCard>
      </View>
      {!finished ? (
        <View style={styles.gap}>
          <Button label={running ? c.stopSession : c.startSession} icon={running ? 'stop-outline' : 'play-outline'} onPress={() => { if (running) { setRunning(false); setFinished(true); } else setRunning(true); }} />
          {running && ph.phase === 'prep' ? <Button label={c.skipPrep} variant="ghost" onPress={() => setElapsed(prompt.prepSec)} /> : null}
        </View>
      ) : null}

      <Card style={styles.gap}>
        <SectionTitle>{c.recorderTitle}</SectionTitle>
        <Pill label={recorder.available ? c.recorderTitle : c.recorderOff.split(':')[0]} tone="warning" icon="mic-off-outline" />
        <Text style={styles.muted}>{c.recorderOff}</Text>
        <Text style={styles.muted}>{c.recorderNote}</Text>
      </Card>

      {finished && !done ? (
        <View style={styles.gap}>
          <SectionTitle>{c.oralEvalTitle}</SectionTitle>
          <RubricForm c={c} criteria={rubric.criteria} scores={scores} onChange={setScores} generic={rubric.source === 'generic'} />
          <Input label={c.notesLabel} placeholder={c.notesHint} value={notes} onChangeText={setNotes} multiline />
          <Button label={c.oralSave} icon="save-outline" disabled={pct == null} onPress={save} />
        </View>
      ) : null}
      {done ? (
        <Card style={styles.gap}>
          <Text style={styles.statement}>{c.oralSaved} · {pct} %</Text>
          <Button label={c.backToBank} variant="secondary" onPress={() => router.replace('/oral')} style={{ marginTop: spacing.md }} />
        </Card>
      ) : null}
    </Screen>
  );
}
