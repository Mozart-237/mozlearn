import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { childIsMinor, getRules, inactivityStatus, requireUser, screenStatus, setRules } from '../../features/guardian/repository';
import { formatHm, parseHm, type Rules } from '../../features/guardian/logic';
import { deniedText } from '../../features/guardian/labels';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));
const num = (s: string): number | null | undefined => { const v = s.trim(); if (!v) return null; const n = Number(v); return Number.isInteger(n) ? n : undefined; };

export default function ScreenTimeScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!); const d = new Date();
    const r = await getRules(db!, u);
    return { u, ...r, minor: await childIsMinor(db!, u, Date.now()), status: await screenStatus(db!, u, d.getHours() * 60 + d.getMinutes()), inact: await inactivityStatus(db!, u) };
  }, [db]);
  const [f, setF] = useState<{ limit: string; qs: string; qe: string; inact: string } | null>(null);
  const [asGuardian, setAsGuardian] = useState(false); const [err, setErr] = useState(''); const [ok, setOk] = useState(false);
  const header = <ScreenHeader title={c.tTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const form = f ?? { limit: data.rules.dailyLimitMin?.toString() ?? '', qs: formatHm(data.rules.quietStartMin), qe: formatHm(data.rules.quietEndMin), inact: data.rules.inactivityDays?.toString() ?? '' };
  const save = async () => {
    const limit = num(form.limit); const inact = num(form.inact);
    const qs = form.qs.trim() ? parseHm(form.qs) : null; const qe = form.qe.trim() ? parseHm(form.qe) : null;
    if (limit === undefined || inact === undefined || (form.qs.trim() && qs === null) || (form.qe.trim() && qe === null)) { setErr(c.tTimeFmt); setOk(false); return; }
    const rules: Rules = { dailyLimitMin: limit, quietStartMin: qs, quietEndMin: qe, inactivityDays: inact };
    const r = await setRules(db!, data.u, rules, asGuardian ? 'guardian' : 'child');
    if (!r.ok) { setErr(deniedText(t, r.reason)); setOk(false); return; }
    setErr(''); setOk(true); setF(null); reload();
  };
  const stateText = { free: c.tStateFree, ok: c.tStateOk, near: c.tStateNear, limit: c.tStateLimit, quiet: c.tStateQuiet }[data.status.state];
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.tIntro}</Text>
      <Card>
        <Pill label={stateText} tone={data.status.state === 'limit' || data.status.state === 'quiet' ? 'warning' : 'primary'} />
        <Text style={styles.body}>{fill(c.tUsed, { u: data.status.usedMin })}</Text>
        {data.status.leftMin !== null ? <Text style={styles.muted}>{fill(c.tLeft, { l: data.status.leftMin })}</Text> : null}
        {data.inact.days !== null ? <Text style={styles.muted}>{data.inact.alert ? fill(c.tInactAlert, { n: data.inact.days }) : c.tInactOk}</Text> : null}
        <Text style={styles.muted}>{c.tAlertsNote}</Text>
      </Card>
      <View style={styles.gap}>
        <SectionTitle>{c.tTitle}</SectionTitle>
        {data.setBy ? <Text style={styles.muted}>{fill(c.tBy, { w: data.setBy === 'guardian' ? c.tByGuardian : c.tByChild })}</Text> : null}
        <Input label={c.tLimit} value={form.limit} onChangeText={(v) => setF({ ...form, limit: v })} keyboardType="number-pad" maxLength={3} />
        <Input label={c.tQuietStart} value={form.qs} onChangeText={(v) => setF({ ...form, qs: v })} maxLength={5} />
        <Input label={c.tQuietEnd} value={form.qe} onChangeText={(v) => setF({ ...form, qe: v })} maxLength={5} />
        <Input label={c.tInact} value={form.inact} onChangeText={(v) => setF({ ...form, inact: v })} keyboardType="number-pad" maxLength={2} />
        {data.minor ? <Toggle value={asGuardian} onChange={setAsGuardian} label={c.tGuardianMode} /> : null}
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        {ok ? <Text style={styles.ok} accessibilityLiveRegion="polite">{c.tSaved}</Text> : null}
        <Button label={c.tSave} onPress={save} />
      </View>
    </Screen>
  );
}
