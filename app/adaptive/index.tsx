import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '../../components/ui/Button';
import { Card, ListItem, SectionTitle } from '../../components/ui/Display';
import { StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { dueTopics, fmt, rankWeak, missedItems, replan } from '../../features/adaptive/logic';
import { applyMoves, countNotebookDue, loadGoal, loadReplanItems, loadTopicStats } from '../../features/adaptive/repository';
import { Body, Note, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

export default function AdaptiveHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const w = t.wp_c2;
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const state = useLoad(async (d, uid) => {
    const today = todayLocal();
    const stats = await loadTopicStats(d, uid, lang);
    const goal = await loadGoal(d, uid);
    const items = await loadReplanItems(d, uid, today);
    return {
      today, goal, weak: rankWeak(stats), due: dueTopics(stats, Date.now()).slice(0, 5), notebook: await countNotebookDue(d, uid, Date.now()),
      missed: missedItems(items, today).length, items,
    };
  }, [lang]);
  return (
    <Page title={w.adaptiveTitle} subtitle={w.adaptiveIntro}>
      <Body state={state}>
        {(d) => (
          <View style={styles.col}>
            <SectionTitle>{w.weakTitle}</SectionTitle>
            {d.weak.length === 0 ? <StateView kind="empty" title={w.weakEmpty} /> : d.weak.map((s, i) => (
              <ListItem key={s.topicId} index={i} title={s.name} icon="trending-down-outline" tone="warning" progress={s.mastery}
                subtitle={fmt(w.weakMeta, { pct: Math.round(s.mastery * 100), n: s.attempts })} onPress={() => router.push('/study' as never)} />
            ))}
            <SectionTitle>{w.dueTitle}</SectionTitle>
            {d.due.length === 0 ? <Note text={w.dueEmpty} /> : d.due.map((s, i) => (
              <ListItem key={s.topicId} index={i} title={s.name} subtitle={w.dueMeta} icon="repeat-outline" onPress={() => router.push('/study' as never)} />
            ))}
            {d.notebook > 0 ? <ListItem title={fmt(w.notebookDue, { n: d.notebook })} icon="journal-outline" tone="danger" onPress={() => router.push('/notebook' as never)} /> : null}
            <SectionTitle>{w.replanTitle}</SectionTitle>
            <Card>
              {!d.goal?.target_date ? <Text style={styles.body}>{w.replanNoPlan}</Text> : d.missed === 0 ? <Text style={styles.body}>{w.replanNone}</Text> : (
                <View style={styles.col}>
                  <Text style={styles.body}>{fmt(w.replanMissed, { n: d.missed })}</Text>
                  <Note text={w.replanHint} />
                  <Button label={w.replanApply} icon="refresh-outline" onPress={() => {
                    if (!db || !d.goal?.target_date) return;
                    const r = replan(d.items, d.today, d.goal.target_date, d.goal.daily_minutes);
                    applyMoves(db, r.moves).then(() => { setMsg(fmt(w.replanDone, { moved: r.moves.length, left: r.unplaced.length })); state.reload(); }).catch(() => setMsg(w.error));
                  }} />
                </View>
              )}
              {msg ? <Text style={styles.strong} accessibilityLiveRegion="polite">{msg}</Text> : null}
            </Card>
            <Button label={w.weekLink} variant="secondary" icon="calendar-outline" onPress={() => router.push('/adaptive/week' as never)} />
            <Button label={w.specialLink} variant="secondary" icon="flag-outline" onPress={() => router.push('/adaptive/special' as never)} />
            <Button label={w.diagLink} variant="ghost" icon="compass-outline" onPress={() => router.push('/diagnostic' as never)} />
          </View>
        )}
      </Body>
    </Page>
  );
}
