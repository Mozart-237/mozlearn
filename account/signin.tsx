import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import { Intro, LoadingBlock, Note, SimBanner } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { EMAIL_CODE_LENGTH, isValidEmailCode, maskEmail, normalizeEmail } from '../../features/identity/account';
import { completeSignIn, listIdentities, loadExtra, startGuest, type LinkedIdentity, type SignInOutcome } from '../../features/identity/repository';
import { getSocialProvider, registerThisDevice, storeToken } from '../../features/identity/service';
import type { SignInResult, SocialProvider } from '../../features/identity/transport';
import { errorCodeOf, errorText, fill, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  error: { color: colors.danger, fontSize: font.small, marginBottom: spacing.md },
  cta: { marginTop: spacing.sm },
  sent: { color: colors.text, fontSize: font.subtitle, fontWeight: '700', marginBottom: spacing.md },
  gap: { height: spacing.md },
  hint: { color: colors.muted, fontSize: font.caption, marginTop: spacing.sm, lineHeight: 18 },
}));

export default function SignInScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const router = useRouter();
  const { db, userId, loaded, transport, reload } = useIdentity();
  const social = getSocialProvider(transport);

  const [isGuest, setIsGuest] = useState(false);
  const [identities, setIdentities] = useState<LinkedIdentity[]>([]);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [cooldown, setCooldown] = useState(30);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SignInOutcome | null>(null);

  useEffect(() => {
    if (!db || !userId) return;
    let off = false;
    Promise.all([loadExtra(db, userId), listIdentities(db, userId)])
      .then(([x, ids]) => { if (!off) { setIsGuest(x.isGuest); setIdentities(ids); } })
      .catch(() => undefined);
    return () => { off = true; };
  }, [db, userId, outcome]);

  useEffect(() => {
    if (sentAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  const header = <ScreenHeader title={t.wp_a1.signinTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded) return <Screen>{header}<LoadingBlock /></Screen>;

  const finish = async (provider: 'email' | 'google' | 'facebook', identifier: string, r: SignInResult) => {
    if (!transport.simulated) await storeToken(r.token);
    const res = await completeSignIn(db, {
      provider, identifier, remoteId: r.remoteId, isNewAccount: r.isNewAccount, simulated: transport.simulated,
      displayName: r.displayName, fallbackName: t.wp_a1.guestName, lang, countryId: null,
    });
    await registerThisDevice(db, res.userId, transport).catch(() => undefined);
    reload();
    setOutcome(res);
  };

  const sendCode = async () => {
    const normalized = sentTo ?? normalizeEmail(email);
    if (!normalized) { setError(t.wp_a1.emailInvalid); return; }
    setBusy(true); setError(null);
    try {
      const r = await transport.requestEmailCode(normalized);
      setSentTo(normalized); setCooldown(r.retryAfterSec); setSentAt(Date.now()); setNow(Date.now()); setCode('');
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const verify = async () => {
    if (!sentTo || !isValidEmailCode(code)) return;
    setBusy(true); setError(null);
    try { await finish('email', sentTo, await transport.verifyEmailCode(sentTo, code.trim())); }
    catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const signSocial = async (provider: SocialProvider) => {
    setBusy(true); setError(null);
    try {
      const token = await social.getIdToken(provider);
      const r = await transport.signInSocial(provider, token);
      await finish(provider, r.email ?? (provider === 'google' ? 'Google' : 'Facebook'), r);
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const guest = async () => {
    setBusy(true);
    try { await startGuest(db, { displayName: t.wp_a1.guestName, lang, countryId: null }); reload(); router.back(); }
    catch { setError(t.wp_a1.errUnknown); } finally { setBusy(false); }
  };

  if (outcome) {
    return (
      <Screen>
        {header}
        {transport.simulated ? <SimBanner text={t.wp_a1.simBanner} /> : null}
        <StateView
          kind="empty"
          title={t.wp_a1.signinDone}
          body={outcome.convertedFromGuest ? t.wp_a1.signinKept : outcome.existingServerAccount ? t.wp_a1.signinExisting : t.wp_a1.signinNew}
          actionLabel={t.common.continue}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const left = sentAt === null ? 0 : Math.max(0, cooldown - Math.floor((now - sentAt) / 1000));
  const socialOn = (p: SocialProvider) => social.isAvailable(p);
  const providerName = (p: LinkedIdentity['provider']) => (p === 'email' ? t.wp_a1.providerEmail : p === 'google' ? t.wp_a1.providerGoogle : t.wp_a1.providerFacebook);

  return (
    <Screen>
      {header}
      {transport.simulated ? <SimBanner text={t.wp_a1.simBanner} /> : null}
      {isGuest ? <Note tone="brand" icon="person-outline" text={t.wp_a1.guestNote} /> : <Intro text={t.wp_a1.signinIntro} />}

      <SectionTitle>{t.wp_a1.emailSection}</SectionTitle>
      <FadeIn>
        <Card>
          {sentTo === null ? (
            <View>
              <Input
                label={t.wp_a1.emailLabel} icon="mail-outline" value={email} onChangeText={setEmail}
                keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254}
                accessibilityLabel={t.wp_a1.emailLabel}
              />
              <Button label={t.wp_a1.sendCode} onPress={sendCode} loading={busy} disabled={!email.trim()} fullWidth />
            </View>
          ) : (
            <View>
              <Text style={styles.sent}>{fill(t.wp_a1.codeSentTo, { email: maskEmail(sentTo) })}</Text>
              <Input
                label={t.wp_a1.codeLabel} icon="keypad-outline" value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH))}
                keyboardType="number-pad" maxLength={EMAIL_CODE_LENGTH} autoFocus accessibilityLabel={t.wp_a1.codeLabel}
              />
              {transport.simulated ? <Text style={styles.hint}>{t.wp_a1.simCodeHint}</Text> : null}
              <View style={styles.gap} />
              <Button label={t.wp_a1.verify} onPress={verify} loading={busy} disabled={!isValidEmailCode(code)} fullWidth />
              <Button label={left > 0 ? fill(t.wp_a1.resendIn, { s: left }) : t.wp_a1.resend} variant="ghost" disabled={left > 0 || busy} onPress={sendCode} />
              <Button label={t.wp_a1.changeEmail} variant="ghost" onPress={() => { setSentTo(null); setCode(''); setError(null); }} />
            </View>
          )}
        </Card>
      </FadeIn>
      {error ? <Text style={[styles.error, { marginTop: spacing.md }]} accessibilityRole="alert">{error}</Text> : null}

      <SectionTitle>{t.wp_a1.socialSection}</SectionTitle>
      <Button label={t.wp_a1.continueGoogle} icon="logo-google" variant="secondary" fullWidth disabled={busy || !socialOn('google')} onPress={() => signSocial('google')} />
      <View style={styles.gap} />
      <Button label={t.wp_a1.continueFacebook} icon="logo-facebook" variant="secondary" fullWidth disabled={busy || !socialOn('facebook')} onPress={() => signSocial('facebook')} />
      {!socialOn('google') ? <Text style={styles.hint}>{t.wp_a1.socialUnavailable}</Text> : null}

      {!userId ? (
        <View>
          <SectionTitle>{t.wp_a1.guestSection}</SectionTitle>
          <Text style={styles.hint}>{t.wp_a1.guestBody}</Text>
          <View style={styles.gap} />
          <Button label={t.wp_a1.guestStart} icon="walk-outline" variant="ghost" fullWidth loading={busy} onPress={guest} />
        </View>
      ) : null}

      {identities.length > 0 ? (
        <View>
          <SectionTitle>{t.wp_a1.linkedSection}</SectionTitle>
          {identities.map((i, n) => (
            <ListItem
              key={i.id} index={n} icon="link-outline" title={providerName(i.provider)} subtitle={i.provider === 'email' ? maskEmail(i.identifier) : i.identifier}
              right={i.simulated ? <Pill label={t.wp_a1.simulation} tone="warning" /> : <Pill label={t.wp_a1.verified} tone="success" />}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
