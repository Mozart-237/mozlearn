import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { loadPrefs, loadSettings, logBlockedPush, requireUser, saveSettings, setPref } from '../../features/notify/repository';
import { CATEGORIES, allChannels, clampCap, fill, type Category, type Settings } from '../../features/notify/logic';
import { categoryLabel } from '../../features/notify/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

function Stepper({ value, onChange, label, styles, c, fmt }: { value: number; onChange: (n: number) => void; label: string; styles: ReturnType<typeof useStyles>['styles']; c: { pLess: string; pMore: string }; fmt: string }) {
  return (
    <View style={styles.row} accessibilityLabel={label}>
      <Button label="-" variant="secondary" onPress={() => onChange(value - 1)} />
      <Text style={styles.body}>{fmt}</Text>
      <Button label="+" variant="secondary" onPress={() => onChange(value + 1)} />
    </View>
  );
}

export default function NotifyPrefs() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_j; const router = useRouter();
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false); const [test, setTest] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    return { u, settings: await loadSettings(db!, u), prefs: await loadPrefs(db!, u),
      rems: await db!.getAllAsync<{ id: string; kind: string; hour: number; minute: number; enabled: number }>('SELECT id, kind, hour, minute, enabled FROM reminders WHERE user_id = ?', [u]) };
  }, [db]);
  useEffect(() => { if (data) setS(data.settings); }, [data]);
  const header = <ScreenHeader title={c.pTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data || !s) return (<Screen>{header}<Skeleton height={160} radiusSize={16} /></Screen>);
  const chLabel = { push: c.chPush, sms: c.chSms, email: c.chEmail, whatsapp: c.chWhatsapp } as const;
  const runTest = async () => {
    const ch = allChannels()[0];
    const r = await ch.send({ id: 'test', title: '', body: '', category: 'system' });
    await logBlockedPush(db!, data.u, r.channel, null); setTest(c.pTestRes);
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.pIntro}</Text>
      <SectionTitle>{c.pCats}</SectionTitle>
      {CATEGORIES.map((cat: Category) => (
        <Card key={cat}><Toggle label={categoryLabel(c, cat)} value={data.prefs[cat]} onChange={async (v) => { await setPref(db!, data.u, cat, v); reload(); }} /></Card>
      ))}
      <SectionTitle>{c.pQuiet}</SectionTitle>
      <Card>
        <Toggle label={c.pQuietOn} value={s.quietEnabled} onChange={(v) => { setS({ ...s, quietEnabled: v }); setSaved(false); }} />
        <Stepper styles={styles} c={c} label={c.pFrom} value={s.quietStart} fmt={fill(c.pFrom, { h: s.quietStart })} onChange={(n) => { setS({ ...s, quietStart: ((n % 24) + 24) % 24 }); setSaved(false); }} />
        <Stepper styles={styles} c={c} label={c.pTo} value={s.quietEnd} fmt={fill(c.pTo, { h: s.quietEnd })} onChange={(n) => { setS({ ...s, quietEnd: ((n % 24) + 24) % 24 }); setSaved(false); }} />
      </Card>
      <SectionTitle>{c.pCap}</SectionTitle>
      <Card>
        <Text style={styles.body}>{fill(c.pCapHelp, { n: s.dailyCap })}</Text>
        <Stepper styles={styles} c={c} label={c.pCap} value={s.dailyCap} fmt={String(s.dailyCap)} onChange={(n) => { setS({ ...s, dailyCap: clampCap(n) }); setSaved(false); }} />
      </Card>
      <View style={styles.gap}><Button label={c.pSave} onPress={async () => { await saveSettings(db!, data.u, s); setSaved(true); }} /></View>
      {saved ? <Text style={styles.muted} accessibilityLiveRegion="polite">{c.pSaved}</Text> : null}
      <SectionTitle>{c.pReminders}</SectionTitle>
      {data.rems.length === 0 ? <Card><Text style={styles.muted}>{c.pRemEmpty}</Text></Card> : data.rems.map((r) => (
        <Card key={r.id}><Text style={styles.body}>{`${r.kind} · ${String(r.hour).padStart(2, '0')}:${String(r.minute).padStart(2, '0')}`}</Text><View style={styles.row}><Pill label={r.enabled ? c.pRemOn : c.pRemOff} tone={r.enabled ? 'success' : 'warning'} /></View></Card>
      ))}
      <SectionTitle>{c.pChannels}</SectionTitle>
      <Card>
        <Text style={styles.muted}>{c.pChannelsBody}</Text>
        {allChannels().map((ch) => (<View key={ch.channel} style={styles.row}><Text style={styles.body}>{chLabel[ch.channel]}</Text><Pill label={c.chUnavailable} tone="warning" /></View>))}
        <View style={styles.gap}><Button label={c.pTest} variant="secondary" onPress={runTest} /></View>
        {test ? <Text style={styles.muted} accessibilityLiveRegion="polite">{test}</Text> : null}
      </Card>
      <Card><Text style={styles.muted}>{c.pHonest}</Text></Card>
    </Screen>
  );
}
