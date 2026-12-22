import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { getEssay, getPrompt, saveDraft, startEssay, submitEssay, type EssayItem } from '../../features/written/repository';
import { countWords, formatClock, shouldAutosave, timeLevel, wordStatus } from '../../features/written/logic';
import { kindLabel } from '../../features/written/ui/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  statement: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.md },
  clock: { fontSize: font.title, fontWeight: '900', color: colors.text },
  warn: { color: colors.warning },
  over: { color: colors.danger },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
}));

export default function WrittenEditor() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d2;
  const router = useRouter();
  const p = useLocalSearchParams<{ prompt?: string; essay?: string; custom?: string; kind?: string }>();
  const [essay, setEssay] = useState<EssayItem | null>(null);
  const [statement, setStatement] = useState('');
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<'body' | 'plan'>('body');
  const [plan, setPlan] = useState('');
  const [body, setBody] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [target, setTarget] = useState('');
  const [limitMin, setLimitMin] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const saved = useRef({ plan: '', body: '' });
  const lastEdit = useRef(0);
  const created = useRef(false);

  const load = useCallback(async () => {
    if (!db) return;
    setFailed(false);
    try {
      let id = p.essay;
      if (!id) {
        if (created.current) return;
        created.current = true;
        const pr = p.prompt ? await getPrompt(db, lang, p.prompt) : null;
        id = await startEssay(db, { promptId: pr?.id, customTitle: p.custom, kind: pr?.kind ?? p.kind ?? 'dissertation', wordsTarget: pr?.wordsTarget, timeLimitSec: pr?.durationMin ? pr.durationMin * 60 : null });
      }
      const e = await getEssay(db, lang, id);
      if (!e) { setFailed(true); return; }
      const pr = e.promptId ? await getPrompt(db, lang, e.promptId) : null;
      setStatement(pr?.statement ?? '');
      setEssay(e); setPlan(e.plan); setBody(e.body); setElapsed(e.elapsedSec);
      setTarget(e.wordsTarget ? String(e.wordsTarget) : ''); setLimitMin(e.timeLimitSec ? String(Math.round(e.timeLimitSec / 60)) : '');
      saved.current = { plan: e.plan, body: e.body };
    } catch { setFailed(true); }
  }, [db, lang, p.essay, p.prompt, p.custom, p.kind]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!running) return;
    const h = setInterval(() => setElapsed((x) => x + 1), 1000);
    return () => clearInterval(h);
  }, [running]);

  const tNum = target ? parseInt(target, 10) || null : null;
  const limitSec = limitMin ? (parseInt(limitMin, 10) || 0) * 60 || null : null;
  const persist = useCallback(async () => {
    if (!db || !essay) return;
    setState('saving');
    try {
      await saveDraft(db, essay.id, { plan, body, elapsedSec: elapsed, wordsTarget: tNum, timeLimitSec: limitSec });
      saved.current = { plan, body };
      setState('saved');
    } catch { setState('idle'); }
  }, [db, essay, plan, body, elapsed, tNum, limitSec]);

  useEffect(() => {
    lastEdit.current = Date.now();
    const h = setTimeout(() => { if (shouldAutosave(saved.current, { plan, body }, lastEdit.current, Date.now())) persist(); }, 1600);
    return () => clearTimeout(h);
  }, [plan, body, persist]);
  useEffect(() => { if (!running) persist(); }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = <ScreenHeader title={essay ? (kindLabel(c, essay.kind)) : c.writtenTitle} onBack={() => { persist(); router.back(); }} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!essay) return (<Screen>{header}<Skeleton height={120} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={220} radiusSize={16} /></Screen>);

  const wc = countWords(body);
  const ws = wordStatus(wc, tNum);
  const lvl = timeLevel(elapsed, limitSec);
  const wsLabel = ws === 'under' ? c.wordsUnder : ws === 'over' ? c.wordsOver : ws === 'ok' ? c.wordsOk : '';
  const submit = async () => {
    if (!db) return;
    if (!body.trim()) { Alert.alert(c.emptyEssay); return; }
    await persist();
    try { await submitEssay(db, essay.id); setRunning(false); router.replace({ pathname: '/written/evaluate', params: { essay: essay.id } }); } catch { Alert.alert(t.states.errorTitle); }
  };

  return (
    <Screen>
      {header}
      <Card>
        <Text style={styles.statement}>{essay.title}</Text>
        {statement ? <Text style={[styles.muted, { marginTop: spacing.sm }]}>{statement}</Text> : null}
        <View style={styles.row}><Pill label={`${c.example}`} tone="warning" />{lvl === 'over' ? <Pill label={c.timeUp} tone="danger" /> : null}</View>
      </Card>

      <View style={styles.bar}>
        <Text style={[styles.clock, lvl === 'warn' && styles.warn, lvl === 'over' && styles.over]} accessibilityLabel={c.timerStart}>
          {formatClock(limitSec ? limitSec - elapsed : elapsed)}
        </Text>
        <Button label={running ? c.timerPause : c.timerStart} variant={running ? 'secondary' : 'primary'} icon={running ? 'pause-outline' : 'play-outline'} onPress={() => setRunning((r) => !r)} />
      </View>
      <View style={styles.bar}>
        <Input label={c.targetWords} value={target} keyboardType="number-pad" onChangeText={(v) => setTarget(v.replace(/\D/g, ''))} />
        <Input label={c.timeLimitMin} value={limitMin} keyboardType="number-pad" onChangeText={(v) => setLimitMin(v.replace(/\D/g, ''))} />
      </View>

      <View style={styles.row}>
        <Chip label={c.bodyLabel} selected={tab === 'body'} onPress={() => setTab('body')} />
        <Chip label={c.planLabel} selected={tab === 'plan'} onPress={() => setTab('plan')} />
      </View>
      {tab === 'body' ? (
        <Input value={body} onChangeText={setBody} multiline placeholder={c.bodyHint} accessibilityLabel={c.bodyLabel} style={{ minHeight: 260 }} />
      ) : (
        <Input value={plan} onChangeText={setPlan} multiline placeholder={c.planHint} accessibilityLabel={c.planLabel} style={{ minHeight: 260 }} />
      )}
      <View style={styles.bar}>
        <Text style={styles.muted}>{wc} {c.words}{wsLabel ? ` · ${wsLabel}` : ''}</Text>
        <Text style={styles.muted}>{state === 'saving' ? c.saving : state === 'saved' ? c.saved : ''}</Text>
      </View>
      <Text style={styles.muted}>{c.wordsRule}</Text>
      <View style={{ height: spacing.lg }} />
      <Button label={c.submit} icon="checkmark-circle-outline" onPress={submit} />
    </Screen>
  );
}
