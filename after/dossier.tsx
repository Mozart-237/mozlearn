import React from 'react';
import { Text, View } from 'react-native';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { totalsByCurrency } from '../../features/postexam2/logic';
import { RecordManager, dash } from '../../features/postexam2/records';
import { Banner, Page, ReminderToggle, TaskChecklist, useStyles } from '../../features/postexam2/ui';

export default function Dossier() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  return (
    <Page title={w.dossierTitle} subtitle={w.dossierIntro}>
      <Banner text={w.officialListFirst} />
      <TaskChecklist listId="dossier" allowDue />
      <ReminderToggle kind="b2_dossier" label={w.remindTasks} />
      <SectionTitle>{w.feesTitle}</SectionTitle>
      <Text style={styles.small}>{w.feesHonesty}</Text>
      <RecordManager cfg={{
        table: 'b2_money', where: "scope = 'fees'", order: 'IFNULL(due_date, \'9999\'), created_at',
        fields: [
          { key: 'label', label: w.fLabel, required: true }, { key: 'amount', label: w.fAmount, type: 'number', required: true },
          { key: 'currency', label: w.fCurrency, required: true }, { key: 'due_date', label: w.dueDate, type: 'date' },
          { key: 'paid', label: w.fStatus, type: 'choice', options: ['0', '1'], labels: { '0': w.unpaid, '1': w.paid } },
          { key: 'note', label: w.fNote },
        ],
        defaults: { paid: '0' },
        extraSave: (v) => ({ ...v, scope: 'fees', paid: Number(v.paid ?? 0) }),
        title: (r) => `${r.label} · ${r.amount} ${r.currency}`,
        subtitle: (r) => `${r.paid === 1 ? w.paid : w.unpaid} · ${w.dueDate}: ${dash(r.due_date, w.notProvided)}`,
        pill: (r) => ({ label: r.paid === 1 ? w.paid : w.unpaid, tone: r.paid === 1 ? 'success' : 'warning' }),
        emptyTitle: w.feesEmpty, emptyBody: w.feesEmptyBody, addLabel: w.feesAdd, formTitle: w.feesAdd,
        header: (rows) => (
          <Card>
            <Text style={styles.strong}>{w.feesTotals}</Text>
            {rows.length === 0 ? <Text style={styles.small}>{w.notProvided}</Text> : totalsByCurrency(rows as { amount: number; currency: string; paid: number }[]).map((x) => (
              <View key={x.currency}><Text style={styles.body}>{x.currency || '—'} : {w.total} {x.total} · {w.paid} {x.paid} · {w.remaining} {x.remaining}</Text></View>
            ))}
          </Card>
        ),
      }} />
    </Page>
  );
}
