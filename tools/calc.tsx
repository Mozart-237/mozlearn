import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Card, SectionTitle, Chip } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { CalcError, evaluate, formatNumber, memoryOp, pushHistory, type AngleMode, type HistoryItem, type MemoryOp } from '../../features/tools/calc';
import { addHistory, clearHistory, getPref, loadHistory, setPref } from '../../features/tools/repository';
import { Body, Key, Page, fmt, useLoad, useStyles, useUserId } from '../../features/tools/ui';

const KEYS = ['sin(', 'cos(', 'tan(', 'asin(', 'acos(', 'atan(', 'ln(', 'log(', 'exp(', 'sqrt(', '^', '(', ')', '!', '%', 'pi', 'e', '+', '-', '*', '/'];
const SHOW: Record<string, string> = { 'sqrt(': '√', '*': '×', '/': '÷', pi: 'π' };

export default function Calculator() {
  const { t, db } = useApp();
  const w = t.wp_c3;
  const { styles } = useStyles();
  const uid = useUserId();
  const state = useLoad((d, u) => loadHistory(d, u));
  const [expr, setExpr] = useState('');
  const [mode, setMode] = useState<AngleMode>('deg');
  const [mem, setMem] = useState(0);
  const [ans, setAns] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hist, setHist] = useState<HistoryItem[] | null>(null);

  useEffect(() => { if (state.data) setHist((h) => h ?? state.data); }, [state.data]);
  useEffect(() => {
    if (!db || !uid) return;
    getPref<AngleMode>(db, uid, 'calc_mode', 'deg').then(setMode).catch(() => {});
    getPref<number>(db, uid, 'calc_mem', 0).then((v) => setMem(Number.isFinite(v) ? v : 0)).catch(() => {});
  }, [db, uid]);

  const persist = (key: string, v: unknown) => { if (db && uid) setPref(db, uid, key, v).catch(() => {}); };
  const calc = async () => {
    try {
      const v = evaluate(expr, { mode, ans, mem });
      setResult(v); setErr(null); setAns(v);
      const item = { expr: expr.trim(), result: formatNumber(v) };
      setHist((h) => pushHistory(h ?? [], item));
      if (db && uid) await addHistory(db, uid, item);
    } catch (e) {
      setResult(null);
      setErr((w.calcErr as Record<string, string>)[e instanceof CalcError ? e.code : 'syntax']);
    }
  };
  const doMem = (op: MemoryOp) => {
    let value: number | null = result;
    if (value === null && expr.trim()) { try { value = evaluate(expr, { mode, ans, mem }); } catch { value = null; } }
    const next = memoryOp(mem, op, value);
    setMem(next); persist('calc_mem', next);
  };
  const setAngle = (m: AngleMode) => { setMode(m); persist('calc_mode', m); };

  return (
    <Page title={w.calcTitle} subtitle={w.calcIntro}>
      <View style={styles.col}>
        <Input label={w.calcExprLabel} value={expr} onChangeText={setExpr} placeholder={w.calcPlaceholder} autoCapitalize="none" autoCorrect={false}
          returnKeyType="done" onSubmitEditing={calc} accessibilityLabel={w.calcExprLabel} />
        <View style={styles.row}>
          <Chip label={w.calcDeg} selected={mode === 'deg'} onPress={() => setAngle('deg')} />
          <Chip label={w.calcRad} selected={mode === 'rad'} onPress={() => setAngle('rad')} />
        </View>
        <View style={styles.row}>
          {KEYS.map((k) => <Key key={k} label={SHOW[k] ?? k} a11y={fmt(w.calcInsert, { k })} onPress={() => setExpr((x) => x + k)} />)}
          <Key label="ans" a11y={w.calcAns} onPress={() => setExpr((x) => `${x}ans`)} />
          <Key label="m" a11y={w.calcMR} onPress={() => setExpr((x) => `${x}m`)} />
        </View>
        <View style={styles.row}>
          <Key label="MC" a11y={w.calcMC} onPress={() => doMem('MC')} />
          <Key label="M+" a11y={w.calcMPlus} onPress={() => doMem('M+')} />
          <Key label="M−" a11y={w.calcMMinus} onPress={() => doMem('M-')} />
          <Key label="MS" a11y={w.calcMS} onPress={() => doMem('MS')} />
          <Text style={styles.small} accessibilityLiveRegion="polite">{fmt(w.calcMemory, { v: formatNumber(mem) })}</Text>
        </View>
        <Button label={w.calcEval} onPress={calc} fullWidth />
        <Card accessibilityLabel={w.calcTitle}>
          <View accessibilityLiveRegion="polite">
            {err ? <Text style={styles.errText}>{err}</Text> : result !== null ? <Text style={styles.big}>{fmt(w.calcResult, { v: formatNumber(result) })}</Text> : <Text style={styles.small}>{w.calcHelp}</Text>}
          </View>
        </Card>
        <SectionTitle>{w.calcHistory}</SectionTitle>
        <Body state={{ ...state, data: hist }}>
          {(list) => list.length === 0 ? <Text style={styles.small}>{w.calcHistoryEmpty}</Text> : (
            <View style={styles.col}>
              {list.map((h, i) => (
                <Card key={`${i}-${h.expr}`} onPress={() => setExpr(h.expr)} accessibilityLabel={`${h.expr} = ${h.result}`}>
                  <Text style={styles.mono}>{h.expr}</Text>
                  <Text style={styles.strong}>= {h.result}</Text>
                </Card>
              ))}
              <Button label={w.calcClearHistory} variant="ghost" onPress={async () => { setHist([]); if (db && uid) await clearHistory(db, uid); }} />
            </View>
          )}
        </Body>
      </View>
    </Page>
  );
}
