import React from 'react';
import { useApp } from '../../state/AppContext';
import { Banner, Page, ReminderToggle, TaskChecklist } from '../../features/postexam2/ui';

export default function Supplies() {
  const { t } = useApp();
  const w = t.wp_b2;
  return (
    <Page title={w.suppliesTitle} subtitle={w.suppliesIntro}>
      <Banner text={w.suppliesHonesty} />
      <TaskChecklist listId="supplies" allowDue />
      <ReminderToggle kind="b2_equipment" label={w.remindEquipment} hour={19} />
    </Page>
  );
}
