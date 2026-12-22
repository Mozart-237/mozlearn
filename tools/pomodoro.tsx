import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, HeroCard, ProgressBar } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { DEFAULT_PREFS, LIMITS, formatClock, initialState, isDone, nextPhase, pause, phaseMs, remaining, reset, sanitizePrefs, start, type PomoPrefs, type PomoState } from '../../features/tools/pomodoro';
import { focusStats, getPref, recordFocus, setPref } from '../../features/tools/repository';
import { Key, Note, Page, fmt, useStyles, useUserId } from '../../features/tools/ui';

const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

export default function Pomodoro() {
  const { t, db } = useApp();
  const w = t.wp_c3;
  const { styles } = useStyles();
  const uid = useUserId();
  const [prefs, setPrefs] = useState<PomoPrefs>(DEFAULT_PREFS);
  const [st, setSt] = useState<PomoState>(initialState(DEFAULT_PREFS));
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState(false);
  const [stats, setStats] = useState({ sessions: 0, minutes: 0 });
  const stRef = useRef(st); stRef.current = st;

  const refresh = () => { if (db && uid) focusStats(db, uid, startOfDay()).then(setStats).catch(() => {}); };
  useEffect(() => {
    if (!db || !uid) return;
    getPref<Partial<PomoPrefs>>(db, uid, 'pomodoro', DEFAULT_PREFS).then((p) => { const s = sanitizePrefs(p); setPrefs(s); setSt(initialState(s)); }).catch(() => {});
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, uid]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!isDone(st, now)) return;
    setDone(true);
    if (st.phase === 'focus' && db && uid) recordFocus(db, uid, prefs.focusMin).then(refresh).catch(() => {});
    setSt(nextPhase(st, prefs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const total = phaseMs(st.phase, prefs);
  const left = remaining(st, now);
  const change = (k: keyof PomoPrefs, d: number) => {
    const p = sanitizePrefs({ ...prefs, [k]: prefs[k] + d });
    setPrefs(p);
    if (!st.running) setSt((s) => reset(s, p));
    if (db && uid) setPref(db, uid, 'pomodoro', p).catch(() => {});
  };
  const label = (w.pmPhase as Record<string, string>)[st.phase];
  const fields: [keyof PomoPrefs, string][] = [['focusMin', w.pmFocus], ['shortMin', w.pmShort], ['longMin', w.pmLong], ['cycles', w.pmCycles]];

  return (
    <Page title={w.pmTitle} subtitle={w.pmIntro}>
      <View style={styles.col}>
        <HeroCard>
          <Text style={styles.label}>{label} · {fmt(w.pmRound, { n: st.round, total: prefs.cycles })}</Text>
          <Text style={styles.big} accessibilityRole="timer" accessibilityLabel={`${label} ${formatClock(left)}`}>{formatClock(left)}</Text>
          <ProgressBar value={total ? 1 - left / total : 0} />
        </HeroCard>
        {done ? <Text style={styles.strong} accessibilityLiveRegion="polite">{w.pmDone}</Text> : null}
        <View style={styles.row}>
          {st.running
            ? <Button label={w.pmPause} icon="pause" onPress={() => setSt(pause(st, Date.now()))} />
            : <Button label={w.pmStart} icon="play" onPress={() => { setDone(false); setSt(start(st, Date.now())); }} />}
          <Button label={w.pmReset} variant="secondary" onPress={() => setSt(reset(st, prefs))} />
          <Button label={w.pmSkip} variant="ghost" onPress={() => setSt(nextPhase(st, prefs))} />
        </View>
        <Card accessibilityLabel={w.pmToday}><Text style={styles.body}>{fmt(w.pmToday, { n: stats.sessions, m: stats.minutes })}</Text></Card>
        <Text style={styles.label}>{w.pmPrefs}</Text>
        {fields.map(([k, lab]) => (
          <View key={k} style={styles.rowBetween}>
            <Text style={[styles.body, { flex: 1 }]}>{lab}</Text>
            <Key label="−" a11y={`${lab} −`} disabled={prefs[k] <= LIMITS[k][0]} onPress={() => change(k, -1)} />
            <Text style={[styles.strong, { minWidth: 28, textAlign: 'center' }]}>{prefs[k]}</Text>
            <Key label="+" a11y={`${lab} +`} disabled={prefs[k] >= LIMITS[k][1]} onPress={() => change(k, 1)} />
          </View>
        ))}
        <Note text={w.pmNote} />
      </View>
    </Page>
  );
}
