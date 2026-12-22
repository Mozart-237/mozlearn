import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { SCHOL_KINDS, SCHOL_STATUSES, upcoming } from '../../features/funding/logic';
import { daysUntil } from '../../features/postexam2/logic';
import { RecordManager, dash } from '../../features/postexam2/records';
import { Banner, Page, ReminderToggle, TaskChecklist, todayLocal, useStyles } from '../../features/postexam2/ui';

export default function Scholarships() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const [openId, setOpenId] = useState<string | null>(null);
  const kinds = w.scholKinds as Record<string, string>;
  const sts = w.scholStatus as Record<string, string>;
  return (
    <Page title={w.scholTitle} subtitle={w.scholIntro}>
      <Banner text={w.scholHonesty} />
      <RecordManager cfg={{
        table: 'b2_schol', order: "CASE WHEN deadline IS NULL THEN 1 ELSE 0 END, deadline",
        fields: [
          { key: 'name', label: w.fTitle, required: true },
          { key: 'kind', label: w.fKind, type: 'choice', options: SCHOL_KINDS, labels: kinds },
          { key: 'organisation', label: w.fOrganisation }, { key: 'opens_on', label: w.opensOn, type: 'date' },
          { key: 'deadline', label: w.deadline, type: 'date' }, { key: 'amount_note', label: w.fAmountNote },
          { key: 'url', label: w.fUrl },
          { key: 'status', label: w.fStatus, type: 'choice', options: SCHOL_STATUSES, labels: sts },
          { key: 'note', label: w.fNote, type: 'multiline' },
        ],
        defaults: { kind: 'national', status: 'watch' },
        title: (r) => String(r.name),
        subtitle: (r) => {
          const d = daysUntil(r.deadline as string | null, todayLocal());
          const left = d === null ? w.notProvided : d < 0 ? w.deadlinePassed : `${d} ${w.daysShort}`;
          return `${kinds[String(r.kind)] ?? r.kind} · ${w.deadline}: ${dash(r.deadline, w.notProvided)} (${left}) · ${w.fAmountNote}: ${dash(r.amount_note, w.notProvided)}`;
        },
        pill: (r) => ({ label: sts[String(r.status)] ?? String(r.status), tone: r.status === 'won' ? 'success' : r.status === 'lost' ? 'danger' : 'primary' }),
        emptyTitle: w.scholEmpty, emptyBody: w.scholEmptyBody, addLabel: w.scholAdd, formTitle: w.scholAdd,
        header: (rows) => {
          const soon = upcoming(rows as { id: string; deadline: string | null; status: string }[], todayLocal(), 30);
          return (
            <Card>
              <Text style={styles.strong}>{w.scholSoon}</Text>
              <Text style={styles.body}>{soon.length ? soon.map((s) => `${(rows.find((r) => r.id === s.id) as { name: string }).name} (${s.deadline})`).join(' · ') : w.none}</Text>
            </Card>
          );
        },
        rowExtra: (r) => (
          <View style={styles.col}>
            <Button label={openId === r.id ? w.hideDossier : w.showDossier} variant="ghost" icon="folder-open-outline" onPress={() => setOpenId(openId === r.id ? null : r.id)} />
            {openId === r.id ? <TaskChecklist listId={`schol:${r.id}`} allowDue /> : null}
          </View>
        ),
      }} />
      <SectionTitle>{w.reminders}</SectionTitle>
      <ReminderToggle kind="b2_schol" label={w.remindSchol} />
    </Page>
  );
}
