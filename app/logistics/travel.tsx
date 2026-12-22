import React, { useState } from 'react';
import { Text } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { daysUntil } from '../../features/postexam2/logic';
import { RecordManager, dash } from '../../features/postexam2/records';
import { TRIP_MODES, planDeparture, tripCost } from '../../features/logistics/logic';
import { MockRouteTransport } from '../../features/logistics/transport';
import { Banner, Page, ReminderToggle, TaskChecklist, todayLocal, useStyles } from '../../features/postexam2/ui';

export default function Travel() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const [route, setRoute] = useState<string | null>(null);
  const modes = w.tripModes as Record<string, string>;
  return (
    <Page title={w.travelTitle} subtitle={w.travelIntro}>
      <Banner text={w.travelHonesty} />
      <RecordManager cfg={{
        table: 'b2_trips', order: "IFNULL(exam_date, '9999'), created_at",
        fields: [
          { key: 'label', label: w.fExam, required: true }, { key: 'center', label: w.fCenter },
          { key: 'exam_date', label: w.examDate, type: 'date' }, { key: 'exam_time', label: w.examTime, type: 'time' },
          { key: 'travel_min', label: w.travelMin, type: 'int' }, { key: 'buffer_min', label: w.bufferMin, type: 'int' },
          { key: 'mode', label: w.fMode, type: 'choice', options: TRIP_MODES, labels: modes },
          { key: 'cost', label: w.fCost, type: 'number' }, { key: 'currency', label: w.fCurrency }, { key: 'note', label: w.fNote, type: 'multiline' },
        ],
        defaults: { mode: 'bus' },
        title: (r) => String(r.label),
        subtitle: (r) => {
          const d = daysUntil(r.exam_date as string | null, todayLocal());
          return `${dash(r.center, w.notProvided)} · ${w.examDate}: ${dash(r.exam_date, w.notProvided)}${d !== null && d >= 0 ? ` (${d} ${w.daysShort})` : ''}`;
        },
        emptyTitle: w.tripsEmpty, emptyBody: w.tripsEmptyBody, addLabel: w.tripAdd, formTitle: w.tripAdd,
        header: (rows) => {
          const costs = tripCost(rows as { cost?: number | null; currency?: string | null }[]);
          return (
            <Card>
              <Text style={styles.strong}>{w.tripBudget}</Text>
              <Text style={styles.body}>{costs.length ? costs.map((c) => `${c.total} ${c.currency}`).join(' · ') : w.notProvided}</Text>
              <Button label={w.routeSim} variant="secondary" icon="map-outline" onPress={async () => { const e = await new MockRouteTransport().estimate('', ''); setRoute(e.simulated ? w.routeNotConnected : String(e.minutes)); }} />
              {route ? <Text style={styles.warn}>{route}</Text> : null}
            </Card>
          );
        },
        rowExtra: (r) => {
          const p = r.exam_time && r.travel_min != null ? planDeparture(String(r.exam_time), Number(r.travel_min), Number(r.buffer_min ?? 0)) : null;
          return <Text style={styles.small}>{p ? `${w.leaveBy} ${p.leaveBy}${p.previousDay ? ` (${w.previousDay})` : ''} · ${w.arriveBy} ${p.arriveBy}` : w.departureNeeds}</Text>;
        },
      }} />
      <SectionTitle>{w.travelChecklist}</SectionTitle>
      <TaskChecklist listId="travel" allowDue />
      <ReminderToggle kind="b2_travel" label={w.remindTravel} />
    </Page>
  );
}
