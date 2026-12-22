import React from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, Pill, ProgressBar, SectionTitle, Toggle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { SPECIAL_KINDS, diffDays, fmt, suggestKind, type SpecialKind } from '../../features/adaptive/logic';
import { loadGoal, loadSpecial, setSpecialDone, startSpecial, stopSpecial } from '../../features/adaptive/repository';
import { Banner, Body, Note, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Special() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const w = t.wp_c2;
  const today = todayLocal();
  const state = useLoad(async (d, uid) => ({ uid, goal: await loadGoal(d, uid), tasks: await loadSpecial(d, uid) }));
  const tpl = w.tpl as Record<string, string>;
  const names = w.plans as Record<string, string>;
  const descs = w.plansDesc as Record<string, string>;
  return (
    <Page title={w.specialTitle} subtitle={w.specialIntro}>
      <Body state={state}>
        {({ uid, goal, tasks }) => {
          const exam = goal?.target_date ?? null;
          const left = exam ? diffDays(today, exam) : null;
          const sug = suggestKind(left);
          return (
            <View style={styles.col}>
              {exam ? <Text style={styles.strong}>{fmt(w.daysLeft, { n: Math.max(0, left ?? 0) })}</Text> : <Banner text={w.noExamDate} />}
              {SPECIAL_KINDS.map((k: SpecialKind) => {
                const mine = tasks.filter((x) => x.plan === k);
                const done = mine.filter((x) => x.done === 1).length;
                return (
                  <Card key={k} accessibilityLabel={names[k]}>
                    <View style={styles.row}>
                      <SectionTitle>{names[k]}</SectionTitle>
                      {sug === k ? <Pill label={w.suggested} tone="brand" icon="star-outline" /> : null}
                    </View>
                    <Note text={descs[k]} />
                    {mine.length === 0 ? (
                      <Button label={w.startPlan} icon="play-outline" onPress={() => { if (db) startSpecial(db, uid, k, exam, today).then(state.reload).catch(() => {}); }} />
                    ) : (
                      <View style={styles.col}>
                        <Text style={styles.strong}>{fmt(w.progressOf, { done, total: mine.length })}</Text>
                        <ProgressBar value={done / mine.length} />
                        {mine.map((x) => (
                          <View key={x.id}>
                            <Toggle label={tpl[`${k}_${x.tpl_key}`] ?? x.tpl_key} value={x.done === 1} onChange={(v) => { if (db) setSpecialDone(db, uid, x.id, v).then(state.reload).catch(() => {}); }} />
                            <Text style={styles.small}>{fmt(w.dueOn, { date: x.due_date })}</Text>
                          </View>
                        ))}
                        <Button label={w.stopPlan} variant="ghost" icon="stop-circle-outline" onPress={() => { if (db) stopSpecial(db, uid, k).then(state.reload).catch(() => {}); }} />
                      </View>
                    )}
                  </Card>
                );
              })}
              <Note text={w.unreviewed} />
            </View>
          );
        }}
      </Body>
    </Page>
  );
}
