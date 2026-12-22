import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, Pill, SectionTitle } from '../../components/ui/Display';
import { StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';
import { addDays, groupByDay, mondayOf, weekDays, weekday } from '../../features/adaptive/logic';
import { loadPlanItems } from '../../features/adaptive/repository';
import { Body, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Week() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_c2;
  const today = todayLocal();
  const [start, setStart] = useState(mondayOf(today));
  const state = useLoad(async (d, uid) => groupByDay(await loadPlanItems(d, uid, start, addDays(start, 6)), weekDays(start)), [start]);
  const kinds = w.kinds as Record<string, string>;
  const statuses = w.statuses as Record<string, string>;
  return (
    <Page title={w.weekTitle}>
      <View style={styles.row}>
        <Button label={w.weekPrev} variant="secondary" icon="chevron-back" onPress={() => setStart(addDays(start, -7))} />
        <Button label={w.weekToday} variant="ghost" onPress={() => setStart(mondayOf(today))} />
        <Button label={w.weekNext} variant="secondary" icon="chevron-forward" onPress={() => setStart(addDays(start, 7))} />
      </View>
      <Body state={state}>
        {(days) => days.every((d) => d.items.length === 0) ? <StateView kind="empty" title={w.weekNoPlan} /> : (
          <View style={styles.col}>
            {days.map((d) => (
              <Card key={d.day} accessibilityLabel={`${w.weekdays[weekday(d.day)]} ${d.day}`}>
                <SectionTitle>{`${w.weekdays[weekday(d.day)]} · ${d.day}${d.day === today ? ` · ${w.weekToday}` : ''}`}</SectionTitle>
                {d.items.length === 0 ? <Text style={styles.small}>{w.weekEmpty}</Text> : d.items.map((i) => (
                  <View key={i.id} style={styles.row}>
                    <Text style={styles.body}>{kinds[i.kind] ?? i.kind}{i.duration_min ? ` · ${i.duration_min} ${w.min}` : ''}</Text>
                    <Pill label={statuses[i.status] ?? i.status} tone={i.status === 'done' ? 'success' : i.status === 'skipped' ? 'warning' : 'primary'} />
                  </View>
                ))}
                {d.minutes > 0 ? <Text style={styles.small}>{w.total} : {d.minutes} {w.min}</Text> : null}
              </Card>
            ))}
          </View>
        )}
      </Body>
    </Page>
  );
}
