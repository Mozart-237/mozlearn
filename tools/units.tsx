import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Card, Chip } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { QUANTITIES, QUANTITY_LIST, convert, formatValue, type Quantity } from '../../features/tools/units';
import { Key, Page, fmt, useStyles } from '../../features/tools/ui';

export default function Units() {
  const { t } = useApp();
  const w = t.wp_c3;
  const { styles } = useStyles();
  const [q, setQ] = useState<Quantity>('length');
  const [from, setFrom] = useState('km');
  const [to, setTo] = useState('m');
  const [val, setVal] = useState('1');
  const units = QUANTITIES[q].units;
  const pick = (nq: Quantity) => { setQ(nq); const u = QUANTITIES[nq].units; setFrom(u[0].id); setTo(u[Math.min(1, u.length - 1)].id); };
  const n = val.trim() === '' ? NaN : Number(val.replace(',', '.'));
  const out = Number.isFinite(n) ? convert(q, from, to, n) : null;
  const sym = (id: string) => units.find((u) => u.id === id)?.symbol ?? id;
  const UnitRow = ({ value, set, label }: { value: string; set: (v: string) => void; label: string }) => (
    <View style={styles.col}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>{units.map((u) => <Key key={u.id} label={u.symbol} selected={value === u.id} onPress={() => set(u.id)} />)}</View>
    </View>
  );
  return (
    <Page title={w.uTitle} subtitle={w.uIntro}>
      <View style={styles.col}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {QUANTITY_LIST.map((x) => <Chip key={x} label={(w.uQuantity as Record<string, string>)[x]} selected={q === x} onPress={() => pick(x)} />)}
        </ScrollView>
        <Input label={w.uValue} value={val} onChangeText={setVal} keyboardType="numbers-and-punctuation" accessibilityLabel={w.uValue} />
        {UnitRow({ value: from, set: setFrom, label: w.uFrom })}
        <Button label={w.uSwap} icon="swap-vertical-outline" variant="secondary" onPress={() => { setFrom(to); setTo(from); }} />
        {UnitRow({ value: to, set: setTo, label: w.uTo })}
        <Card accessibilityLabel={w.uTitle}>
          <View accessibilityLiveRegion="polite">
            {out === null
              ? <Text style={styles.errText}>{Number.isFinite(n) ? w.uBelowZero : w.uInvalid}</Text>
              : <Text style={styles.big}>{fmt(w.uResult, { a: formatValue(n), from: sym(from), b: formatValue(out), to: sym(to) })}</Text>}
          </View>
        </Card>
      </View>
    </Page>
  );
}
