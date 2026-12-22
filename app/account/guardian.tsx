import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Chip, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note, SimBanner } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { loadProfile } from '../../features/profile/repository';
import { normalizePhone } from '../../features/auth/phone';
import {
  EMAIL_CODE_LENGTH, isMinor, isValidBirthYear, isValidEmailCode, minorPolicy, normalizeGuardianContact, type GuardianStatus,
} from '../../features/identity/account';
import {
  loadExtra, loadGuardian, saveBirthYear, saveGuardianRequest, setGuardianStatus, type GuardianRecord,
} from '../../features/identity/repository';
import { errorCodeOf, errorText, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  error: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700', marginBottom: spacing.sm },
  gap: { height: spacing.md },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
}));

export default function GuardianScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { db, userId, loaded, transport } = useIdentity();

  const [birth, setBirth] = useState('');
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [guardian, setGuardian] = useState<GuardianRecord | null>(null);
  const [phoneCode, setPhoneCode] = useState('');
  const [ready, setReady] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'email' | 'phone'>('email');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const refresh = useCallback(async () => {
    if (!db || !userId) return;
    const [x, g, p] = await Promise.all([loadExtra(db, userId), loadGuardian(db, userId), loadProfile(db).catch(() => null)]);
    setBirthYear(x.birthYear); setBirth(x.birthYear ? String(x.birthYear) : ''); setGuardian(g); setPhoneCode(p?.countryPhoneCode ?? '');
    setReady(true);
  }, [db, userId]);

  useEffect(() => { refresh().catch(() => setReady(true)); }, [refresh]);

  const header = <ScreenHeader title={t.wp_a1.guardianTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || !ready) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId) {
    return <Screen>{header}<Note tone="warning" text={t.wp_a1.needProfile} /><Button label={t.wp_a1.goSignin} onPress={() => router.push('/account/signin')} fullWidth /></Screen>;
  }

  const nowYear = new Date().getFullYear();
  const minor = isMinor(birthYear, nowYear);
  const status: GuardianStatus = guardian?.status ?? 'none';
  const policy = minorPolicy(minor, status);

  const saveBirth = async () => {
    const y = Number(birth);
    if (!isValidBirthYear(y, nowYear)) { setError(t.wp_a1.birthInvalid); return; }
    setBusy(true); setError(null);
    try { await saveBirthYear(db, userId, y); setBirthYear(y); setSaved(true); } catch { setError(t.wp_a1.errUnknown); } finally { setBusy(false); }
  };

  const send = async () => {
    const normalized = normalizeGuardianContact(contact, kind, phoneCode, normalizePhone);
    if (!normalized) { setError(kind === 'email' ? t.wp_a1.emailInvalid : t.wp_a1.phoneInvalid); return; }
    setBusy(true); setError(null);
    try {
      const r = await transport.requestGuardianConsent({ contact: normalized, kind, guardianName: name.trim(), childLabel: String(birthYear ?? '') });
      await saveGuardianRequest(db, userId, { contact: normalized, kind, name, requestId: r.requestId, simulated: transport.simulated });
      setCode(''); await refresh();
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const verify = async () => {
    if (!guardian?.requestId || !isValidEmailCode(code)) return;
    setBusy(true); setError(null);
    try {
      const r = await transport.verifyGuardianConsent(guardian.requestId, code.trim());
      if (r.verified) { await setGuardianStatus(db, userId, 'verified'); await refresh(); } else setError(t.wp_a1.errInvalidCode);
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const restart = async () => { await setGuardianStatus(db, userId, 'declined'); await refresh(); };

  const statusLabel = status === 'verified' ? t.wp_a1.statusVerified : status === 'pending' ? t.wp_a1.statusPending : status === 'declined' ? t.wp_a1.statusDeclined : t.wp_a1.statusNone;
  const tone = status === 'verified' ? 'success' : status === 'declined' ? 'danger' : 'warning';

  return (
    <Screen>
      {header}
      {transport.simulated ? <SimBanner text={t.wp_a1.simBanner} /> : null}
      <Intro text={t.wp_a1.guardianIntro} />

      <SectionTitle>{t.wp_a1.birthSection}</SectionTitle>
      <Card>
        <Input label={t.wp_a1.birthLabel} icon="calendar-outline" value={birth} onChangeText={(v) => { setBirth(v.replace(/\D/g, '').slice(0, 4)); setSaved(false); }} keyboardType="number-pad" maxLength={4} accessibilityLabel={t.wp_a1.birthLabel} />
        <Button label={t.common.save} onPress={saveBirth} loading={busy} disabled={birth.length !== 4} fullWidth />
        {saved ? <Text style={styles.ok} accessibilityLiveRegion="polite">{t.wp_a1.saved}</Text> : null}
      </Card>
      {birthYear !== null ? (
        <View style={{ marginTop: spacing.md }}>
          <Note tone={minor ? 'warning' : 'success'} icon={minor ? 'shield-outline' : 'checkmark-circle-outline'} text={minor ? t.wp_a1.minorYes : t.wp_a1.minorNo} />
        </View>
      ) : null}

      {minor ? (
        <View>
          <SectionTitle>{t.wp_a1.guardianSection}</SectionTitle>
          <ListItem icon="people-outline" title={t.wp_a1.guardianStatus} subtitle={guardian?.contact} right={<Pill label={statusLabel} tone={tone} />} />
          {guardian?.simulated ? <Note tone="warning" icon="flask-outline" text={t.wp_a1.guardianSimNote} /> : null}

          {status === 'pending' && guardian ? (
            <Card>
              <Text style={styles.label}>{t.wp_a1.guardianPendingBody}</Text>
              <Input label={t.wp_a1.codeLabel} icon="keypad-outline" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH))} keyboardType="number-pad" maxLength={EMAIL_CODE_LENGTH} accessibilityLabel={t.wp_a1.codeLabel} />
              {transport.simulated ? <Text style={styles.label}>{t.wp_a1.simCodeHint}</Text> : null}
              <Button label={t.wp_a1.verify} onPress={verify} loading={busy} disabled={!isValidEmailCode(code)} fullWidth />
              <Button label={t.wp_a1.guardianRestart} variant="ghost" onPress={restart} />
            </Card>
          ) : null}

          {status !== 'pending' && status !== 'verified' ? (
            <Card>
              <Input label={t.wp_a1.guardianName} icon="person-outline" value={name} onChangeText={setName} maxLength={80} accessibilityLabel={t.wp_a1.guardianName} />
              <Text style={styles.label}>{t.wp_a1.guardianContactKind}</Text>
              <View style={styles.row}>
                <Chip label={t.wp_a1.providerEmail} selected={kind === 'email'} onPress={() => setKind('email')} />
                <Chip label={t.wp_a1.phone} selected={kind === 'phone'} onPress={() => setKind('phone')} />
              </View>
              <Input label={kind === 'email' ? t.wp_a1.emailLabel : t.wp_a1.phone} icon={kind === 'email' ? 'mail-outline' : 'call-outline'} value={contact} onChangeText={setContact} keyboardType={kind === 'email' ? 'email-address' : 'phone-pad'} autoCapitalize="none" maxLength={254} />
              <Button label={t.wp_a1.guardianSend} onPress={send} loading={busy} disabled={!contact.trim()} fullWidth />
            </Card>
          ) : null}
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}

          <SectionTitle>{t.wp_a1.policySection}</SectionTitle>
          <ListItem icon={policy.publicProfile ? 'eye-outline' : 'eye-off-outline'} title={t.wp_a1.policyPublic} right={<Pill label={policy.publicProfile ? t.wp_a1.on : t.wp_a1.off} tone={policy.publicProfile ? 'success' : 'danger'} />} />
          <ListItem icon="sparkles-outline" title={t.wp_a1.policyAi} subtitle={policy.aiAssistant ? undefined : t.wp_a1.policyAiNeeds} right={<Pill label={policy.aiAssistant ? t.wp_a1.on : t.wp_a1.off} tone={policy.aiAssistant ? 'success' : 'danger'} />} />
          <ListItem icon="megaphone-outline" title={t.wp_a1.policyMarketing} right={<Pill label={policy.marketing ? t.wp_a1.on : t.wp_a1.off} tone={policy.marketing ? 'success' : 'danger'} />} />
        </View>
      ) : null}
      {minor ? null : error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </Screen>
  );
}
