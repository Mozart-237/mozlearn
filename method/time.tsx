import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { fmt } from '../../features/adaptive/logic';
import { timeBudget } from '../../features/method/logic';
import { Note, Page, useStyles } from '../../features/adaptive/ui';

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));

export default function TimeTool() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_c2;
  const [total, setTotal] = useState('');
  const [q, setQ] = useState('');
  const [rev, setRev] = useState('10');
  const r = timeBudget(num(total), num(q), num(rev));
  return (
    <Page title={w.timeTitle} subtitle={w.timeIntro}>
      <View style={styles.col}>
        <Input label={w.timeTotal} value={total} onChangeText={setTotal} keyboardType="numeric" />
        <Input label={w.timeQuestions} value={q} onChangeText={setQ} keyboardType="numeric" />
        <Input label={w.timeReview} value={rev} onChangeText={setRev} keyboardType="numeric" />
        <Card accessibilityLabel={w.timeTitle}>
          {!r ? <Text style={styles.body} accessibilityLiveRegion="polite">{w.timeInvalid}</Text> : (
            <View style={styles.col} accessibilityLiveRegion="polite">
              <Text style={styles.strong}>{fmt(w.timePer, { s: Math.round(r.perQuestionSec) })}</Text>
              <Text style={styles.body}>{fmt(w.timeReviewOut, { m: Math.round(r.reviewMin * 10) / 10 })}</Text>
              <SectionTitle>{w.timeCheckpoints}</SectionTitle>
              {r.checkpoints.map((c) => <Text key={c.at} style={styles.body}>{fmt(w.timeCheck, { q: c.at, m: c.minute })}</Text>)}
            </View>
          )}
        </Card>
        <Note text={w.unreviewed} />
      </View>
    </Page>
  );
}
