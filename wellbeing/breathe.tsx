import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { Card, Chip } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { useTheme, makeStyles } from '../../theme/ThemeContext';
import { requireUser } from '../../features/notify/repository';
import { fill } from '../../features/notify/logic';
import { breathPhase, type BreathPattern } from '../../features/wellbeing/logic';
import { saveToolSession } from '../../features/wellbeing/repository';
import { font, spacing } from '../../theme/tokens';

const useStyles = makeStyles((colors) => ({
  center: { alignItems: 'center', marginVertical: spacing.xl },
  orb: { width: 180, height: 180, borderRadius: 90, backgroundColor: colors.primary, opacity: 0.85 },
  big: { color: colors.text, fontSize: font.title, fontWeight: '800', marginTop: spacing.lg, textAlign: 'center' },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
}));
const PAUSE_SEC = 300;

export default function Breathe() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const { animations } = useTheme();
  const c = t.wp_j; const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const pause = mode === 'pause';
  const [pattern, setPattern] = useState<BreathPattern>('calm');
  const [running, setRunning] = useState(false); const [sec, setSec] = useState(0); const [done, setDone] = useState(false);
  const scale = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  const ph = breathPhase(pattern, sec);
  useEffect(() => {
    if (!running || pause) return;
    const to = ph.phase === 'inhale' ? 1 : ph.phase === 'exhale' ? 0.6 : undefined;
    if (to === undefined) return;
    if (!animations) { scale.setValue(to); return; }
    Animated.timing(scale, { toValue: to, duration: ph.left * 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
  }, [ph.phase, running, pause, animations, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = async (completed: boolean) => {
    setRunning(false);
    if (sec > 0) { try { await saveToolSession(db!, await requireUser(db!), pause ? 'pause' : 'breathing', sec, completed); setDone(true); } catch { /* sans utilisateur : rien à enregistrer */ } }
  };
  useEffect(() => { if (pause && running && sec >= PAUSE_SEC) void finish(true); }, [sec]); // eslint-disable-line react-hooks/exhaustive-deps
  const phaseText = ph.phase === 'inhale' ? c.bInhale : ph.phase === 'hold' ? c.bHold : c.bExhale;
  const left = PAUSE_SEC - sec;
  return (
    <Screen>
      <ScreenHeader title={pause ? c.bPauseTitle : c.bTitle} onBack={() => router.back()} backLabel={c.back} />
      {pause ? (
        <Card><Text style={styles.muted}>{c.bPauseBody}</Text></Card>
      ) : (
        <View style={styles.row}>
          <Chip label={c.bCalm} selected={pattern === 'calm'} onPress={() => { setPattern('calm'); setSec(0); }} />
          <Chip label={c.bBox} selected={pattern === 'box'} onPress={() => { setPattern('box'); setSec(0); }} />
        </View>
      )}
      <View style={styles.center} accessibilityLiveRegion="polite">
        {pause ? (
          <Text style={styles.big}>{running ? fill(c.bPauseLeft, { m: Math.floor(left / 60), s: String(left % 60).padStart(2, '0') }) : '5:00'}</Text>
        ) : (
          <>
            <Animated.View style={[styles.orb, { transform: [{ scale }] }]} />
            <Text style={styles.big}>{running ? phaseText : c.bTitle}</Text>
            {running ? <Text style={styles.muted}>{fill(c.bTime, { s: ph.left })}</Text> : null}
          </>
        )}
        {running || done ? <Text style={styles.muted}>{fill(c.bElapsed, { s: sec })}</Text> : null}
        {done ? <Text style={styles.muted}>{c.bDone}</Text> : null}
      </View>
      {running
        ? <Button label={pause ? c.bPauseEnd : c.bStop} variant="secondary" onPress={() => finish(false)} />
        : <Button label={pause ? c.bPauseStart : c.bStart} onPress={() => { setSec(0); setDone(false); setRunning(true); }} />}
    </Screen>
  );
}
