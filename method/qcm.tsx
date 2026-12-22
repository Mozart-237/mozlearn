import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import { Card } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { fmt } from '../../features/adaptive/logic';
import { qcmGuess } from '../../features/method/logic';
import { Note, Page, useStyles } from '../../features/adaptive/ui';

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));

export default function QcmTool() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_c2;
  const [options, setOptions] = useState('4');
  const [elim, setElim] = useState('0');
  const [penalty, setPenalty] = useState('0');
  const r = qcmGuess(num(options), num(elim), num(penalty));
  return (
    <Page title={w.qcmTitle} subtitle={w.qcmIntro}>
      <View style={styles.col}>
        <Input label={w.qcmOptions} value={options} onChangeText={setOptions} keyboardType="numeric" />
        <Input label={w.qcmEliminated} value={elim} onChangeText={setElim} keyboardType="numeric" />
        <Input label={w.qcmPenalty} value={penalty} onChangeText={setPenalty} keyboardType="decimal-pad" />
        <Note text={w.qcmPenaltyHint} />
        <Card accessibilityLabel={w.qcmTitle}>
          {!r ? <Text style={styles.body} accessibilityLiveRegion="polite">{w.qcmInvalid}</Text> : (
            <View style={styles.col} accessibilityLiveRegion="polite">
              <Text style={styles.body}>{fmt(w.qcmChance, { pct: Math.round(r.chance * 100) })}</Text>
              <Text style={styles.body}>{fmt(w.qcmExpected, { v: (Math.round(r.expected * 100) / 100).toString() })}</Text>
              <Text style={styles.strong}>{r.advice === 'guess' ? w.qcmGuess : r.advice === 'neutral' ? w.qcmNeutral : w.qcmSkip}</Text>
            </View>
          )}
        </Card>
        <Note text={w.unreviewed} />
      </View>
    </Page>
  );
}
