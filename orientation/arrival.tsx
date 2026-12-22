import React from 'react';
import { useApp } from '../../state/AppContext';
import { Banner, Page, ReminderToggle, TaskChecklist } from '../../features/postexam2/ui';

export default function Arrival() {
  const { t } = useApp();
  const w = t.wp_b2;
  return (
    <Page title={w.arrivalTitle} subtitle={w.arrivalIntro}>
      <Banner text={w.indicativeList} />
      <TaskChecklist listId="arrival" allowDue />
      <ReminderToggle kind="b2_arrival" label={w.remindTasks} />
    </Page>
  );
}
