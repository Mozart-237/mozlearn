import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { approveGenerated, importGenerated, listGenerated, rejectGenerated, type GeneratedRow } from '../../features/ai/generated';
import { PROMPT_TEMPLATES } from '../../features/ai/prompts';
import type { GenKind } from '../../features/ai/validate';
import { fill } from '../../features/ai/labels';
import { localized } from '../../db/helpers';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  err: { color: colors.danger, fontSize: font.small, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function AiStudio() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_e;
  const router = useRouter();
  const [kind, setKind] = useState<GenKind>('qcm');
  const [json, setJson] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [rows, setRows] = useState<GeneratedRow[] | null>(null);
  const [topics, setTopics] = useState<{ id: string; name: string }[]>([]);
  const [topic, setTopic] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listGenerated(db), db.getAllAsync<{ id: string; name_i18n: string }>('SELECT id, name_i18n FROM topics ORDER BY position LIMIT 30')])
      .then(([r, tp]) => { setRows(r); setTopics(tp.map((x) => ({ id: x.id, name: localized(x.name_i18n, lang) }))); }).catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const kinds: { k: GenKind; label: string }[] = [{ k: 'qcm', label: c.kindQcm }, { k: 'flashcards', label: c.kindFlashcards }, { k: 'lesson', label: c.kindLesson }, { k: 'plan', label: c.kindPlan }];
  const kindLabel = (k: string) => kinds.find((x) => x.k === k)?.label ?? k;
  const doImport = async () => {
    if (!db) return;
    const r = await importGenerated(db, kind, json);
    if (r.ok) { setErrors([]); setMsg(c.importOk); setJson(''); load(); } else { setMsg(''); setErrors(r.errors); }
  };
  const approve = async (row: GeneratedRow) => {
    if (!db) return;
    try { const r = await approveGenerated(db, row.id, topic); setMsg(fill(c.publishedN, { n: r.published })); load(); }
    catch { setMsg(c.topicRequired); }
  };
  const reject = async (row: GeneratedRow) => { if (db) { await rejectGenerated(db, row.id); load(); } };

  const header = <ScreenHeader title={c.studioTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!rows) return (<Screen>{header}<Skeleton height={120} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={80} radiusSize={16} /></Screen>);
  const pending = rows.filter((r) => r.status === 'pending');

  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.studioIntro}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.templatesTitle}</SectionTitle>
        <Text style={styles.muted}>{c.templatesNote}</Text>
        <View style={styles.row}>{PROMPT_TEMPLATES.map((p) => <Pill key={p.id} label={`${kindLabel(p.id)} · ${c.version} ${p.version}`} />)}</View>
      </View>
      <View style={styles.gap}>
        <View style={styles.row}>{kinds.map((x) => <Chip key={x.k} label={x.label} selected={kind === x.k} onPress={() => setKind(x.k)} />)}</View>
        <Input label={c.importLabel} value={json} onChangeText={setJson} placeholder={c.importPlaceholder} multiline autoCapitalize="none" autoCorrect={false} />
        <Button label={c.importButton} onPress={doImport} disabled={!json.trim()} />
        {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
        {errors.length ? <View accessibilityLiveRegion="polite"><Text style={styles.err}>{c.importErrors}</Text>{errors.slice(0, 8).map((e) => <Text key={e} style={styles.err}>• {e}</Text>)}</View> : null}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.pendingTitle}</SectionTitle>
        {pending.length === 0 ? <StateView kind="empty" title={t.states.emptyTitle} body={c.emptyPending} /> : (
          <>
            <Text style={styles.muted}>{c.chooseTopic}</Text>
            <View style={styles.row}>{topics.map((x) => <Chip key={x.id} label={x.name} selected={topic === x.id} onPress={() => setTopic(x.id)} />)}</View>
            {pending.map((r) => (
              <Card key={r.id} style={{ marginBottom: spacing.md }}>
                <Text style={styles.title}>{kindLabel(r.kind)} — {r.title}</Text>
                <Pill label={c.notReviewed} tone="warning" />
                <View style={styles.row}>
                  <Button label={c.approve} onPress={() => approve(r)} />
                  <Button label={c.reject} variant="secondary" onPress={() => reject(r)} />
                </View>
              </Card>
            ))}
          </>
        )}
      </View>
    </Screen>
  );
}
