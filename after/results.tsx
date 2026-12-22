import React from 'react';
import { Text, View } from 'react-native';
import { Pill } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { RESULT_STATUSES, appealState, resultsSummary } from '../../features/postexam2/logic';
import { RecordManager, dash } from '../../features/postexam2/records';
import { Banner, Page, ReminderToggle, todayLocal, useStyles } from '../../features/postexam2/ui';

export default function Results() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const st = w.resultStatus as Record<string, string>;
  const tone = (s: string) => (s === 'admitted' ? 'success' : s === 'rejected' ? 'danger' : s === 'waiting' ? 'primary' : 'warning') as 'success' | 'danger' | 'primary' | 'warning';
  return (
    <Page title={w.resultsTitle} subtitle={w.resultsIntro}>
      <Banner text={w.resultsHonesty} />
      <RecordManager cfg={{
        table: 'b2_results', order: 'IFNULL(published_on, \'9999\') DESC, created_at DESC',
        fields: [
          { key: 'exam_label', label: w.fExam, required: true },
          { key: 'status', label: w.fStatus, type: 'choice', options: RESULT_STATUSES, labels: st },
          { key: 'published_on', label: w.publishedOn, type: 'date' },
          { key: 'appeal_deadline', label: w.appealDeadline, type: 'date' },
          { key: 'rank_note', label: w.rankNote }, { key: 'note', label: w.fNote, type: 'multiline' },
        ],
        defaults: { status: 'waiting' },
        title: (r) => String(r.exam_label),
        subtitle: (r) => `${w.publishedOn}: ${dash(r.published_on, w.notProvided)} · ${w.rankNote}: ${dash(r.rank_note, w.notProvided)}`,
        pill: (r) => ({ label: st[String(r.status)] ?? String(r.status), tone: tone(String(r.status)) }),
        emptyTitle: w.resultsEmpty, emptyBody: w.resultsEmptyBody, addLabel: w.resultsAdd, formTitle: w.resultsAdd,
        header: (rows) => {
          const s = resultsSummary(rows as { status: string }[]);
          return (
            <View style={styles.wrap}>
              {RESULT_STATUSES.map((k) => <Pill key={k} label={`${st[k]} : ${s[k]}`} tone={tone(k)} />)}
            </View>
          );
        },
        rowExtra: (r) => {
          const a = appealState({ status: String(r.status), appeal_deadline: r.appeal_deadline as string | null }, todayLocal());
          if (a.kind === 'none') return null;
          const msg = a.kind === 'unknown' ? w.appealUnknown : a.kind === 'closed' ? w.appealClosed : a.kind === 'today' ? w.appealToday : `${w.appealOpen} ${a.days} ${w.daysShort}`;
          return <Text style={a.kind === 'closed' ? styles.small : styles.warn}>{msg}</Text>;
        },
      }} />
      <ReminderToggle kind="b2_results" label={w.remindResults} />
    </Page>
  );
}
