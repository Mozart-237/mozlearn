import React from 'react';
import { Text, View } from 'react-native';
import { Card, SectionTitle } from '../../components/ui/Display';
import { StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { buildEveSheet, diffDays, fmt, rankWeak } from '../../features/adaptive/logic';
import { countNotebookDue, listMemos, loadFormulas, loadGoal, loadTopicStats } from '../../features/adaptive/repository';
import { Body, Note, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Eve() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const w = t.wp_c2;
  const state = useLoad(async (d, uid) => {
    const goal = await loadGoal(d, uid);
    const stats = await loadTopicStats(d, uid, lang);
    const weak = rankWeak(stats);
    const names = new Map(stats.map((s) => [s.topicId, s.name]));
    return buildEveSheet({
      daysLeft: goal?.target_date ? diffDays(todayLocal(), goal.target_date) : null,
      memos: await listMemos(d, uid), weak, formulas: await loadFormulas(d, weak.map((x) => x.topicId), lang, names), notebookDue: await countNotebookDue(d, uid, Date.now()),
    });
  }, [lang]);
  const items = w.eveItems as Record<string, string>;
  return (
    <Page title={w.eveTitle} subtitle={w.eveIntro}>
      <Body state={state}>
        {(s) => (
          <View style={styles.col}>
            <Text style={styles.strong}>{s.daysLeft === null ? w.eveNoDate : fmt(w.eveDays, { n: Math.max(0, s.daysLeft) })}</Text>
            {s.empty ? <StateView kind="empty" title={w.eveEmpty} /> : null}
            {s.memos.length ? <Card><SectionTitle>{w.eveMemos}</SectionTitle>{s.memos.map((m) => (<View key={m.id}><Text style={styles.strong}>{m.title}</Text><Text style={styles.mono}>{m.formula}</Text></View>))}</Card> : null}
            {s.weak.length ? <Card><SectionTitle>{w.eveWeak}</SectionTitle>{s.weak.map((n) => <Text key={n} style={styles.body}>• {n}</Text>)}</Card> : null}
            {s.formulas.length ? <Card><SectionTitle>{w.eveFormulas}</SectionTitle>{s.formulas.map((f) => (<View key={f.topic}><Text style={styles.strong}>{f.topic}</Text><Text style={styles.mono}>{f.text}</Text></View>))}</Card> : null}
            {s.notebookDue > 0 ? <Text style={styles.body}>{fmt(w.eveErrors, { n: s.notebookDue })}</Text> : null}
            <Card><SectionTitle>{w.eveChecklist}</SectionTitle>{Object.keys(items).map((k) => <Text key={k} style={styles.body}>☐ {items[k]}</Text>)}</Card>
            <Note text={w.unreviewed} />
          </View>
        )}
      </Body>
    </Page>
  );
}
