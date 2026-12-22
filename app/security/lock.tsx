import { markUnlocked } from '../../features/identity/sessionLock';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Avatar, LoadingBlock, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { NoBiometric, PIN_MAX, PIN_MIN, attemptsLeft } from '../../features/identity/pin';
import { sha256Hex } from '../../features/identity/pinHasher';
import { listLocalProfiles, loadPinState, switchProfile, verifyPin, type LocalProfile } from '../../features/identity/securityRepository';
import { fill, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  center: { alignItems: 'center', marginVertical: spacing.xl },
  name: { color: colors.text, fontSize: font.subtitle, fontWeight: '800', marginTop: spacing.md },
  hint: { color: colors.muted, fontSize: font.small, marginTop: spacing.xs, textAlign: 'center' },
  error: { color: colors.danger, fontSize: font.small, marginBottom: spacing.md, textAlign: 'center' },
}));

// Saisie du code PIN d'un profil : sert à ouvrir un profil protégé (appareil partagé) ou à déverrouiller le profil actuel.
export default function LockScreen() {
  const { styles, colors } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { profile } = useLocalSearchParams<{ profile?: string }>();
  const { db, userId, loaded } = useIdentity();
  const m = t.wp_a1;
  const [target, setTarget] = useState<LocalProfile | null | undefined>(undefined);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [bio, setBio] = useState(false);

  const wanted = profile ?? userId;
  useEffect(() => {
    if (!db || !wanted) return;
    listLocalProfiles(db).then((l) => setTarget(l.find((p) => p.id === wanted) ?? null)).catch(() => setTarget(null));
    loadPinState(db, wanted).then((s) => setLockedUntil(s.lockedUntil)).catch(() => undefined);
    NoBiometric.isAvailable().then(setBio).catch(() => undefined);
  }, [db, wanted]);
  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const header = <ScreenHeader title={m.lockTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || target === undefined) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!target) return <Screen>{header}<Note tone="warning" text={m.lockUnknown} /></Screen>;

  const left = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  const open = async () => {
    if (target.id !== userId) await switchProfile(db, target.id);
    markUnlocked(target.id);
    router.replace('/');
  };

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const r = await verifyPin(db, sha256Hex, target.id, pin);
      if (r.status === 'ok' || r.status === 'nopin') { await open(); return; }
      setPin('');
      if (r.status === 'locked') { setLockedUntil(r.lockedUntil); setNow(Date.now()); setError(fill(m.pinLocked, { s: Math.ceil(r.remainingMs / 1000) })); return; }
      if (r.lockedUntil) { setLockedUntil(r.lockedUntil); setNow(Date.now()); setError(fill(m.pinLocked, { s: Math.ceil((r.lockedUntil - Date.now()) / 1000) })); return; }
      setError(fill(m.pinWrong, { n: attemptsLeft(r.failed) }));
    } catch { setError(m.errUnknown); } finally { setBusy(false); }
  };

  const tryBio = async () => { if (await NoBiometric.authenticate(m.biometricReason)) await open(); };

  return (
    <Screen>
      {header}
      <View style={styles.center}>
        <Avatar avatarId={target.avatar} name={target.displayName} size={84} />
        <Text style={styles.name}>{target.displayName}</Text>
        <Text style={styles.hint}>{m.lockHint}</Text>
      </View>
      <Input label={m.pinCurrent} icon="lock-closed-outline" value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, PIN_MAX))} keyboardType="number-pad" secureTextEntry maxLength={PIN_MAX} autoFocus accessibilityLabel={m.pinCurrent} showLabel={m.show} hideLabel={m.hide} />
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      <Button label={m.unlock} icon="lock-open-outline" onPress={submit} loading={busy} disabled={pin.length < PIN_MIN || left > 0} fullWidth />
      {bio ? <Button label={m.useBiometric} variant="ghost" onPress={tryBio} /> : null}
      <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
        <Ionicons name="shield-checkmark-outline" size={20} color={colors.muted} />
        <Text style={styles.hint}>{m.pinForgotten}</Text>
      </View>
    </Screen>
  );
}
