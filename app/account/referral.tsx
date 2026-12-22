import React, { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note, SimBanner } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { normalizeInstitutionCode } from '../../features/identity/account';
import {
  addMembership, ensureReferral, listMemberships, redeemReferralLocal, removeMembership, setReferralStatus, type Membership, type Referral,
} from '../../features/identity/repository';
import { readToken } from '../../features/identity/service';
import { errorCodeOf, errorText, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  code: { color: colors.primary, fontSize: font.headline, fontWeight: '900', letterSpacing: 2, textAlign: 'center', marginVertical: spacing.md },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 18, marginTop: spacing.sm },
}));

export default function ReferralScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { db, userId, loaded, transport } = useIdentity();
  const [ref, setRef] = useState<Referral | null>(null);
  const [members, setMembers] = useState<Membership[]>([]);
  const [ready, setReady] = useState(false);
  const [input, setInput] = useState('');
  const [inst, setInst] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [instErr, setInstErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!db || !userId) return;
    setRef(await ensureReferral(db, userId));
    setMembers(await listMemberships(db, userId));
    setReady(true);
  }, [db, userId]);
  useEffect(() => { refresh().catch(() => setReady(true)); }, [refresh]);

  const header = <ScreenHeader title={t.wp_a1.referralTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || !ready) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId || !ref) {
    return <Screen>{header}<Note tone="warning" text={t.wp_a1.needProfile} /><Button label={t.wp_a1.goSignin} onPress={() => router.push('/account/signin')} fullWidth /></Screen>;
  }

  const redeem = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await redeemReferralLocal(db, userId, input);
      if (!r.ok) { setErr(r.reason === 'format' ? t.wp_a1.referralFormat : r.reason === 'own' ? t.wp_a1.referralOwn : t.wp_a1.referralAlready); return; }
      try {
        const a = await transport.redeemReferral(r.code, await readToken());
        if (a.status === 'accepted') await setReferralStatus(db, userId, 'confirmed');
        else if (a.status === 'invalid' || a.status === 'own_code' || a.status === 'already_used') await setReferralStatus(db, userId, 'rejected');
      } catch { /* hors ligne : le code reste « en attente » */ }
      setInput(''); await refresh();
    } catch { setErr(t.wp_a1.errUnknown); } finally { setBusy(false); }
  };

  const join = async () => {
    const code = normalizeInstitutionCode(inst);
    if (!code) { setInstErr(t.wp_a1.institutionFormat); return; }
    setBusy(true); setInstErr(null);
    try {
      const r = await transport.joinInstitution(code, await readToken());
      await addMembership(db, userId, { code, name: r.name, role: r.role, simulated: transport.simulated });
      setInst(''); await refresh();
    } catch (e) { setInstErr(errorCodeOf(e) === 'unavailable' ? t.wp_a1.institutionUnavailable : errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const statusLabel = ref.status === 'confirmed' ? t.wp_a1.refConfirmed : ref.status === 'rejected' ? t.wp_a1.refRejected : t.wp_a1.refPending;

  return (
    <Screen>
      {header}
      {transport.simulated ? <SimBanner text={t.wp_a1.simBanner} /> : null}
      <Intro text={t.wp_a1.referralIntro} />

      <SectionTitle>{t.wp_a1.myCode}</SectionTitle>
      <Card>
        <Text style={styles.code} selectable accessibilityLabel={`${t.wp_a1.myCode} ${ref.myCode}`}>{ref.myCode}</Text>
        <Text style={styles.hint}>{t.wp_a1.myCodeHint}</Text>
      </Card>

      <SectionTitle>{t.wp_a1.haveCode}</SectionTitle>
      {ref.redeemedCode ? (
        <ListItem icon="gift-outline" title={ref.redeemedCode} subtitle={t.wp_a1.refStatusHint} right={<Pill label={statusLabel} tone={ref.status === 'confirmed' ? 'success' : ref.status === 'rejected' ? 'danger' : 'warning'} />} />
      ) : (
        <Card>
          <Input label={t.wp_a1.referralLabel} icon="gift-outline" value={input} onChangeText={setInput} autoCapitalize="characters" autoCorrect={false} maxLength={14} accessibilityLabel={t.wp_a1.referralLabel} />
          <Button label={t.wp_a1.referralApply} onPress={redeem} loading={busy} disabled={!input.trim()} fullWidth />
          {err ? <Text style={styles.error} accessibilityRole="alert">{err}</Text> : null}
        </Card>
      )}

      <SectionTitle>{t.wp_a1.institutionSection}</SectionTitle>
      <Text style={styles.hint}>{t.wp_a1.institutionIntro}</Text>
      {members.length === 0 ? <Text style={styles.hint}>{t.wp_a1.institutionEmpty}</Text> : null}
      {members.map((m, n) => (
        <ListItem
          key={m.id} index={n} icon="school-outline" title={m.name} subtitle={`${m.code} · ${m.role === 'teacher' ? t.wp_a1.roleTeacher : t.wp_a1.roleStudent}`}
          right={m.simulated ? <Pill label={t.wp_a1.simulation} tone="warning" /> : undefined}
          onPress={() => { removeMembership(db, userId, m.id).then(refresh).catch(() => undefined); }}
        />
      ))}
      {members.length > 0 ? <Text style={styles.hint}>{t.wp_a1.institutionRemoveHint}</Text> : null}
      <Card style={{ marginTop: spacing.md }}>
        <Input label={t.wp_a1.institutionLabel} icon="business-outline" value={inst} onChangeText={setInst} autoCapitalize="characters" autoCorrect={false} maxLength={16} accessibilityLabel={t.wp_a1.institutionLabel} />
        <Button label={t.wp_a1.institutionJoin} onPress={join} loading={busy} disabled={!inst.trim()} fullWidth />
        {instErr ? <Text style={styles.error} accessibilityRole="alert">{instErr}</Text> : null}
      </Card>
    </Screen>
  );
}
