import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useSuccessHaptic } from '../../components/ui/haptics';
import OtpCells from '../../components/ui/OtpCells';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import { useTheme } from '../../theme/ThemeContext';
import { Chip } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadProfile } from '../../features/profile/repository';
import { OTP_LENGTH, cooldownLeft, isValidOtp, maskPhone, normalizePhone } from '../../features/auth/phone';
import { AuthError, type OtpChannel } from '../../features/auth/transport';
import { attachVerifiedPhone, getAuthTransport } from '../../features/auth/session';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function PhoneScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const recover = mode === 'recover';
  const transport = getAuthTransport();

  const [phoneCode, setPhoneCode] = useState('');
  const [input, setInput] = useState('');
  const [channel, setChannel] = useState<OtpChannel>('sms');
  const [phone, setPhone] = useState<string | null>(null); // numéro auquel le code a été envoyé
  const [code, setCode] = useState('');
  const { colors: themeColors } = useTheme();
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [cooldown, setCooldown] = useState(60);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useSuccessHaptic(done);

  useEffect(() => {
    if (!db) return;
    loadProfile(db)
      .then((p) => p && setPhoneCode(p.countryPhoneCode))
      .catch(() => undefined);
  }, [db]);

  useEffect(() => {
    if (sentAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  const header = (
    <ScreenHeader
      title={recover ? t.identity.phoneRecoverTitle : t.identity.phoneTitle}
      onBack={() => router.back()}
      backLabel={t.common.back}
    />
  );

  if (!transport) {
    return (
      <Screen>
        {header}
        <StateView kind="offline" title={t.identity.unavailableTitle} body={t.identity.unavailableBody} />
      </Screen>
    );
  }

  const messageFor = (e: unknown): string => {
    const c = e instanceof AuthError ? e.code : 'unknown';
    if (c === 'invalid_code') return t.identity.invalidCode;
    if (c === 'rate_limited') return t.identity.rateLimited;
    if (c === 'network') return t.identity.networkError;
    return t.identity.unknownError;
  };

  const send = async () => {
    const normalized = phone ?? normalizePhone(input, phoneCode);
    if (!normalized) {
      setError(t.identity.phoneInvalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await transport.requestOtp(normalized, channel);
      setPhone(normalized);
      setCooldown(res.retryAfterSec);
      setSentAt(Date.now());
      setNow(Date.now());
      setCode('');
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!db || !phone || !isValidOtp(code)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await transport.verifyOtp(phone, code);
      await attachVerifiedPhone(db, phone, res.remoteId, res.token);
      setDone(true);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const doneColor = themeColors.green;
    return (
      <Screen>
        {header}
        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <AnimatedSun size={140} target={7} color={doneColor} />
        </View>
        <StateView kind="empty" title={t.identity.phoneLinkedDone} actionLabel={t.common.continue} onAction={() => router.back()} />
      </Screen>
    );
  }

  const left = cooldownLeft(sentAt, now, cooldown);

  return (
    <Screen>
      {header}
      <Text style={styles.intro}>{recover ? t.identity.phoneRecoverIntro : t.identity.phoneLinkIntro}</Text>

      {phone === null ? (
        <View>
          <Input
            label={t.identity.phoneLabel}
            icon="call-outline"
            placeholder={phoneCode ? `+${phoneCode} …` : '+…'}
            value={input}
            onChangeText={setInput}
            keyboardType="phone-pad"
            maxLength={20}
          />
          <Text style={styles.label}>{t.identity.channelLabel}</Text>
          <View style={styles.row}>
            <Chip label={t.identity.channelSms} selected={channel === 'sms'} onPress={() => setChannel('sms')} />
            <Chip label={t.identity.channelWhatsapp} selected={channel === 'whatsapp'} onPress={() => setChannel('whatsapp')} />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={t.identity.sendCode} onPress={send} loading={busy} disabled={!input.trim()} fullWidth style={styles.cta} />
        </View>
      ) : (
        <View>
          <Text style={styles.sent}>{maskPhone(phone)}</Text>
          <OtpCells value={code} onChange={setCode} length={OTP_LENGTH} label={t.identity.codeLabel} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={t.identity.verify} onPress={verify} loading={busy} disabled={!isValidOtp(code)} fullWidth style={styles.cta} />
          <Button
            label={left > 0 ? `${t.identity.resendIn} ${left} s` : t.identity.resend}
            variant="ghost"
            disabled={left > 0 || busy}
            onPress={send}
          />
          <Button
            label={t.identity.changeNumber}
            variant="ghost"
            onPress={() => {
              setPhone(null);
              setCode('');
              setError(null);
            }}
          />
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  intro: { color: colors.muted, fontSize: font.body, lineHeight: 22, marginBottom: spacing.lg },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '600', marginBottom: spacing.sm },
  row: { flexDirection: 'row', marginBottom: spacing.md },
  sent: { color: colors.text, fontSize: font.subtitle, fontWeight: '700', marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.sm },
  cta: { marginTop: spacing.lg },
}));
