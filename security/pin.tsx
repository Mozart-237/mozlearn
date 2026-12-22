import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, ListItem, Pill, SectionTitle, Toggle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { NoBiometric, PIN_MAX, PIN_MIN, attemptsLeft, type PinCheck } from '../../features/identity/pin';
import { randomSalt, sha256Hex } from '../../features/identity/pinHasher';
import { loadPinState, removePin, setBiometricPreference, setPin, verifyPin, type PinState } from '../../features/identity/securityRepository';
import { fill, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type Mode = 'idle' | 'create' | 'change' | 'remove';

const useStyles = makeStyles((colors) => ({
  error: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 18, marginTop: spacing.sm },
  toggleRow: { flexDirection: 'row', alignItems: 'center' },
  toggleText: { flex: 1, marginEnd: spacing.lg },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
}));

const digits = (v: string) => v.replace(/\D/g, '').slice(0, PIN_MAX);

export default function PinScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { db, userId, loaded } = useIdentity();
  const m = t.wp_a1;
  const [state, setState] = useState<PinState | null>(null);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [mode, setMode] = useState<Mode>('idle');
  const [current, setCurrent] = useState('');
  const [pin, setPinValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(async () => {
    if (!db || !userId) return;
    setState(await loadPinState(db, userId));
  }, [db, userId]);

  useEffect(() => { refresh().catch(() => undefined); NoBiometric.isAvailable().then(setBioAvailable).catch(() => undefined); }, [refresh]);
  useEffect(() => {
    if (!state || state.lockedUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state]);

  const header = <ScreenHeader title={m.pinTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || !state) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId) return <Screen>{header}<Note tone="warning" text={m.needProfile} /></Screen>;

  const lockedSec = Math.max(0, Math.ceil((state.lockedUntil - now) / 1000));
  const reset = () => { setMode('idle'); setCurrent(''); setPinValue(''); setConfirm(''); setError(null); };

  const explainCheck = (r: PinCheck | { status: 'nopin' }): string => {
    if (r.status === 'locked') return fill(m.pinLocked, { s: Math.ceil(r.remainingMs / 1000) });
    if (r.status === 'wrong') return r.lockedUntil ? fill(m.pinLocked, { s: Math.ceil((r.lockedUntil - Date.now()) / 1000) }) : fill(m.pinWrong, { n: attemptsLeft(r.failed) });
    return m.errUnknown;
  };

  const submit = async () => {
    setBusy(true); setError(null); setMessage(null);
    try {
      if (mode !== 'create') {
        const r = mode === 'remove' ? await removePin(db, sha256Hex, userId, current) : await verifyPin(db, sha256Hex, userId, current);
        if (r.status !== 'ok') { setError(explainCheck(r)); await refresh(); return; }
        if (mode === 'remove') { setMessage(m.pinRemoved); reset(); await refresh(); return; }
      }
      if (pin !== confirm) { setError(m.pinMismatch); return; }
      const res = await setPin(db, sha256Hex, userId, pin, await randomSalt());
      if (res === 'format') { setError(fill(m.pinFormat, { min: PIN_MIN, max: PIN_MAX })); return; }
      if (res === 'weak') { setError(m.pinWeak); return; }
      setMessage(m.pinSaved); reset(); await refresh();
    } catch { setError(m.errUnknown); } finally { setBusy(false); }
  };

  const setBio = async (on: boolean) => { await setBiometricPreference(db, userId, on); await refresh(); };

  const needsNew = mode === 'create' || mode === 'change';
  const canSubmit = (mode === 'create' || mode === 'change' ? pin.length >= PIN_MIN && confirm.length >= PIN_MIN : true) && (mode === 'create' || current.length >= PIN_MIN);

  return (
    <Screen>
      {header}
      <Intro text={m.pinIntro} />
      <ListItem
        icon={state.hasPin ? 'lock-closed-outline' : 'lock-open-outline'} tone={state.hasPin ? 'success' : 'warning'}
        title={state.hasPin ? m.pinOn : m.pinOff} subtitle={lockedSec > 0 ? fill(m.pinLocked, { s: lockedSec }) : undefined}
        right={<Pill label={state.hasPin ? m.on : m.off} tone={state.hasPin ? 'success' : 'warning'} />}
      />
      {message ? <Text style={styles.ok} accessibilityLiveRegion="polite">{message}</Text> : null}

      {mode === 'idle' ? (
        <View style={{ marginTop: spacing.md }}>
          {state.hasPin ? (
            <View>
              <Button label={m.pinChange} variant="secondary" fullWidth onPress={() => { reset(); setMode('change'); }} />
              <View style={{ height: spacing.md }} />
              <Button label={m.pinRemove} variant="ghost" fullWidth onPress={() => { reset(); setMode('remove'); }} />
            </View>
          ) : (
            <Button label={m.pinCreate} icon="keypad-outline" fullWidth onPress={() => { reset(); setMode('create'); }} />
          )}
        </View>
      ) : (
        <Card style={{ marginTop: spacing.md }}>
          {mode !== 'create' ? <Input label={m.pinCurrent} icon="lock-closed-outline" value={current} onChangeText={(v) => setCurrent(digits(v))} keyboardType="number-pad" secureTextEntry maxLength={PIN_MAX} accessibilityLabel={m.pinCurrent} showLabel={m.show} hideLabel={m.hide} /> : null}
          {needsNew ? (
            <View>
              <Input label={m.pinNew} icon="keypad-outline" value={pin} onChangeText={(v) => setPinValue(digits(v))} keyboardType="number-pad" secureTextEntry maxLength={PIN_MAX} accessibilityLabel={m.pinNew} showLabel={m.show} hideLabel={m.hide} />
              <Input label={m.pinConfirm} icon="keypad-outline" value={confirm} onChangeText={(v) => setConfirm(digits(v))} keyboardType="number-pad" secureTextEntry maxLength={PIN_MAX} accessibilityLabel={m.pinConfirm} showLabel={m.show} hideLabel={m.hide} />
              <Text style={styles.hint}>{fill(m.pinRules, { min: PIN_MIN, max: PIN_MAX })}</Text>
            </View>
          ) : null}
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={mode === 'remove' ? m.pinRemove : t.common.save} variant={mode === 'remove' ? 'danger' : 'primary'} onPress={submit} loading={busy} disabled={!canSubmit} fullWidth />
          <Button label={t.common.cancel} variant="ghost" onPress={reset} />
        </Card>
      )}

      {state.hasPin ? (
        <View>
          <SectionTitle>{m.biometricSection}</SectionTitle>
          <Card>
            <View style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text style={styles.title}>{m.biometric}</Text>
                <Text style={styles.hint}>{bioAvailable ? m.biometricHint : m.biometricUnavailable}</Text>
              </View>
              {bioAvailable ? <Toggle value={state.biometric} onChange={setBio} label={m.biometric} /> : <Pill label={m.unavailable} tone="warning" />}
            </View>
          </Card>
        </View>
      ) : null}
      <Note text={m.pinLocalOnly} icon="phone-portrait-outline" />
    </Screen>
  );
}
