import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { ListItem, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { PLANB_STATUSES, hollandCode, suggestAlternatives, suggestedCategories } from '../../features/orientation/logic';
import { loadAnswers, loadCatalogExams, loadPlanB } from '../../features/orientation/repository';
import { RecordManager, dash } from '../../features/postexam2/records';
import { saveRow } from '../../features/postexam2/store';
import { Body, Banner, Page, useLoad, useStyles } from '../../features/postexam2/ui';

function Suggestions({ onAdded }: { onAdded: () => void }) {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const w = t.wp_b2;
  const state = useLoad(async (d, uid) => {
    const exams = await loadCatalogExams(d, lang);
    const planned = (await loadPlanB(d, uid)).map((r) => String(r.exam_id ?? ''));
    let chosen: string[] = [];
    try { chosen = (await d.getAllAsync<{ exam_id: string }>('SELECT exam_id FROM b1_choices WHERE user_id = ?', [uid])).map((r) => r.exam_id); } catch { chosen = []; }
    const code = hollandCode(await loadAnswers(d, uid));
    const cats = code ? suggestedCategories(code) : [...new Set(exams.map((e) => e.category))];
    return { uid, code, list: suggestAlternatives(exams, cats, [...planned, ...chosen]) };
  }, [lang]);
  const [tick, setTick] = useState(0);
  return (
    <Body state={state}>
      {({ uid, code, list }) => (
        <View style={styles.col} key={tick}>
          <SectionTitle>{w.suggestTitle}</SectionTitle>
          <Text style={styles.small}>{code ? w.suggestFromTest : w.suggestNoTest}</Text>
          {list.length === 0 ? <Text style={styles.small}>{w.suggestEmpty}</Text> : list.map((e, i) => (
            <ListItem key={e.id} index={i} title={e.name} icon="swap-horizontal-outline" right={
              <Button label={w.add} variant="secondary" onPress={() => { if (db) saveRow(db, 'b2_planb', uid, { exam_id: e.id, title: e.name, status: 'idea' }).then(() => { setTick((n) => n + 1); state.reload(); onAdded(); }).catch(() => {}); }} />} />
          ))}
        </View>
      )}
    </Body>
  );
}

export default function PlanB() {
  const { t } = useApp();
  const w = t.wp_b2;
  const [k, setK] = useState(0);
  return (
    <Page title={w.planbTitle} subtitle={w.planbIntro}>
      <Banner text={w.planbHonesty} />
      <Suggestions onAdded={() => setK((n) => n + 1)} />
      <SectionTitle>{w.planbMine}</SectionTitle>
      <RecordManager key={k} cfg={{
        table: 'b2_planb', order: 'created_at DESC',
        fields: [
          { key: 'title', label: w.fTitle, required: true },
          { key: 'status', label: w.fStatus, type: 'choice', options: PLANB_STATUSES, labels: w.planbStatus as Record<string, string> },
          { key: 'deadline', label: w.deadline, type: 'date' }, { key: 'note', label: w.fNote, type: 'multiline' },
        ],
        defaults: { status: 'idea' },
        title: (r) => String(r.title),
        subtitle: (r) => `${(w.planbStatus as Record<string, string>)[String(r.status)] ?? r.status} · ${w.deadline}: ${dash(r.deadline, w.notProvided)}`,
        emptyTitle: w.planbEmpty, emptyBody: w.planbEmptyBody, addLabel: w.planbAdd, formTitle: w.planbAdd,
      }} />
    </Page>
  );
}
