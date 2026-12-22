import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { burdenPct, simulateLoan, validateLoan } from '../../features/funding/logic';
import { parseAmount } from '../../features/postexam2/logic';
import { Banner, Page, useStyles } from '../../features/postexam2/ui';

export default function Loans() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const [p, setP] = useState(''), [r, setR] = useState(''), [m, setM] = useState(''), [inc, setInc] = useState('');
  const input = { principal: parseAmount(p) ?? NaN, annualRatePct: parseAmount(r) ?? NaN, months: Number(m) };
  const touched = p && r && m;
  const bad = touched ? validateLoan(input) : null;
  const res = touched && !bad ? simulateLoan(input) : null;
  const burden = res && parseAmount(inc) ? burdenPct(res.payment, parseAmount(inc) as number) : null;
  const questions = w.loanQuestions as string[];
  return (
    <Page title={w.loansTitle} subtitle={w.loansIntro}>
      <Banner text={w.loansHonesty} />
      <Input label={w.loanPrincipal} value={p} onChangeText={setP} keyboardType="decimal-pad" error={bad === 'principal' ? w.fieldNumber : undefined} />
      <Input label={w.loanRate} value={r} onChangeText={setR} keyboardType="decimal-pad" error={bad === 'rate' ? w.fieldNumber : undefined} />
      <Input label={w.loanMonths} value={m} onChangeText={setM} keyboardType="number-pad" error={bad === 'months' ? w.fieldNumber : undefined} />
      <Input label={w.loanResources} value={inc} onChangeText={setInc} keyboardType="decimal-pad" />
      {res ? (
        <Card accessibilityLabel={w.loanResult}>
          <Text style={styles.strong}>{w.loanResult}</Text>
          <Text style={styles.body}>{w.loanPayment} : {res.payment}</Text>
          <Text style={styles.body}>{w.loanTotal} : {res.totalPaid}</Text>
          <Text style={styles.body}>{w.loanInterest} : {res.totalInterest}</Text>
          {burden !== null ? <Text style={styles.body}>{w.loanBurden} : {burden}%</Text> : null}
          <Text style={[styles.strong, { marginTop: 12 }]}>{w.loanSchedule}</Text>
          {res.schedule.slice(0, 6).map((s) => <Text key={s.n} style={styles.small}>#{s.n} · {s.payment} ({w.loanInterest}: {s.interest}) · {w.loanBalance}: {s.balance}</Text>)}
        </Card>
      ) : <Text style={styles.small}>{w.loanFill}</Text>}
      <SectionTitle>{w.microTitle}</SectionTitle>
      <Text style={styles.small}>{w.microIntro}</Text>
      <View style={styles.col}>{questions.map((q) => <Text key={q} style={styles.body}>• {q}</Text>)}</View>
    </Page>
  );
}
