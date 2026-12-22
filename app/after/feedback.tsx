import React from 'react';
import { Text, View } from 'react-native';
import { Card, Pill } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { splitTopics, topicFrequency, validateFeedback } from '../../features/postexam2/logic';
import { RecordManager, dash } from '../../features/postexam2/records';
import { Banner, Page, useStyles } from '../../features/postexam2/ui';

export default function Feedback() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  return (
    <Page title={w.feedbackTitle} subtitle={w.feedbackIntro}>
      <Banner text={w.feedbackPrivacy} />
      <RecordManager cfg={{
        table: 'b2_feedback', order: 'IFNULL(year, 0) DESC, created_at DESC',
        fields: [
          { key: 'exam_label', label: w.fExam, required: true }, { key: 'year', label: w.fYear, type: 'int' },
          { key: 'topics', label: w.fTopics, type: 'multiline' }, { key: 'advice', label: w.fAdvice, type: 'multiline' },
        ],
        validate: (o) => (validateFeedback({ exam_label: String(o.exam_label ?? ''), year: o.year as number | null, topics: String(o.topics ?? ''), advice: String(o.advice ?? '') }) ? w.feedbackNeedContent : null),
        title: (r) => `${r.exam_label}${r.year ? ` · ${r.year}` : ''}`,
        subtitle: (r) => `${w.fTopics}: ${splitTopics(r.topics as string).join(', ') || w.notProvided} · ${w.fAdvice}: ${dash(r.advice, w.notProvided)}`,
        emptyTitle: w.feedbackEmpty, emptyBody: w.feedbackEmptyBody, addLabel: w.feedbackAdd, formTitle: w.feedbackAdd,
        header: (rows) => {
          const freq = topicFrequency(rows as { topics?: string | null }[]);
          return freq.length ? (
            <Card>
              <Text style={styles.strong}>{w.topicsRecurring}</Text>
              <View style={styles.wrap}>{freq.slice(0, 12).map((f) => <Pill key={f.topic} label={`${f.topic} ×${f.count}`} />)}</View>
            </Card>
          ) : null;
        },
      }} />
    </Page>
  );
}
