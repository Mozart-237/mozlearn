import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { addMood, getLimits, loadLoad, logSleep, moodSummary, recentMoods, setLimits, sleepSummary } from '../../features/wellbeing/repository';
import { requireUser } from '../../features/notify/repository';
import { fill } from '../../features/notify/logic';
import { MOODS, wellbeingAlerts } from '../../features/wellbeing/logic';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function WellbeingHome() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_j; const router = useRouter();
  const [mood, setMood] = useState(0); const [stress, setStress] = useState(0); const [note, setNote] = useState('');
  const [sleepTxt, setSleepTxt] = useState(''); const [limitTxt, setLimitTxt] = useState(''); const [msg, setMsg] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    const load = await loadLoad(db!, u); const sleep = await sleepSummary(db!, u);
    return { u, load, sleep, alerts: wellbeingAlerts(load, sleep), summary: await moodSummary(db!, u), recent: await recentMoods(db!, u, 5), limits: await getLimits(db!, u) };
  }, [db]);
  const header = <ScreenHeader title={c.wTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const moodLabels = [c.m1, c.m2, c.m3, c.m4, c.m5];
  const alertText = { overload: c.aOverload, late_nights: c.aLate, short_sleep: c.aShort, screen_limit: c.aLimit } as const;
  const saveMood = async () => { if (await addMood(db!, data.u, mood, stress || null, note)) { setMsg(c.wSaved); setMood(0); setStress(0); setNote(''); reload(); } };
  const saveSleep = async () => { const h = Number(sleepTxt.replace(',', '.')); if (sleepTxt.trim() && await logSleep(db!, data.u, h)) { setMsg(c.wSleepSaved); setSleepTxt(''); reload(); } else setMsg(c.wSleepInvalid); };
  const saveLimit = async () => { const n = Number(limitTxt); await setLimits(db!, data.u, limitTxt.trim() && n > 0 ? n : null, data.limits.breakEveryMin); setMsg(c.pSaved); reload(); };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.wIntro}</Text>
      <SectionTitle>{c.wMood}</SectionTitle>
      <Card>
        <Text style={styles.body}>{c.wMoodQ}</Text>
        <View style={styles.row}>{MOODS.map((m) => <Chip key={m} label={moodLabels[m - 1]} selected={mood === m} onPress={() => setMood(m)} />)}</View>
        <Text style={styles.muted}>{c.wStress}</Text>
        <View style={styles.row}>{MOODS.map((m) => <Chip key={m} label={String(m)} selected={stress === m} onPress={() => setStress(stress === m ? 0 : m)} />)}</View>
        <Input label={c.wNote} value={note} onChangeText={setNote} multiline />
        <Button label={c.wSave} disabled={!mood} onPress={saveMood} />
      </Card>
      {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      {data.summary.count ? <Text style={styles.muted}>{fill(c.wAvg, { n: data.summary.count, a: data.summary.average ?? '' })}</Text> : <Text style={styles.muted}>{c.wNoMood}</Text>}
      {data.summary.lowStreak ? <Card><Text style={styles.body}>{c.wLowStreak}</Text></Card> : null}
      {data.recent.length ? <View style={styles.gap}><SectionTitle>{c.wRecent}</SectionTitle>
        {data.recent.map((r, i) => <ListItem key={r.id} index={i} title={`${r.day} · ${moodLabels[r.mood - 1]}`} subtitle={r.note ?? undefined} icon="happy-outline" />)}</View> : null}
      <SectionTitle>{c.wAlerts}</SectionTitle>
      {data.alerts.length === 0 ? <Card><Text style={styles.muted}>{c.wNoAlerts}</Text></Card> : data.alerts.map((a) => <Card key={a}><Text style={styles.body}>{alertText[a]}</Text></Card>)}
      <SectionTitle>{c.wTools}</SectionTitle>
      <ListItem title={c.wBreathe} subtitle={c.wBreatheSub} icon="leaf-outline" tone="success" onPress={() => router.push('/wellbeing/breathe')} />
      <ListItem title={c.wPause} subtitle={c.wPauseSub} icon="cafe-outline" tone="brand" onPress={() => router.push('/wellbeing/breathe?mode=pause')} />
      <ListItem title={c.wCare} subtitle={c.wCareSub} icon="heart-outline" tone="danger" onPress={() => router.push('/wellbeing/care')} />
      <SectionTitle>{c.wSleep}</SectionTitle>
      <Card>
        <Input label={c.wSleepQ} value={sleepTxt} onChangeText={setSleepTxt} keyboardType="decimal-pad" />
        <Button label={c.wSleepSave} variant="secondary" onPress={saveSleep} />
        <Text style={styles.muted}>{data.sleep.nights ? fill(c.wSleepAvg, { n: data.sleep.nights, h: data.sleep.avgHours ?? '' }) : c.wSleepNone}</Text>
      </Card>
      <SectionTitle>{c.wLimits}</SectionTitle>
      <Card>
        <Text style={styles.muted}>{fill(c.wToday, { n: data.load.studyMinutesToday })}</Text>
        <Input label={c.wLimitDaily} value={limitTxt} onChangeText={setLimitTxt} keyboardType="number-pad" placeholder={data.limits.dailyLimitMin ? String(data.limits.dailyLimitMin) : ''} />
        <Button label={c.pSave} variant="secondary" onPress={saveLimit} />
      </Card>
      <SectionTitle>{c.wTips}</SectionTitle>
      <Card>{[c.tip1, c.tip2, c.tip3, c.tip4].map((x) => <Text key={x} style={styles.body}>{`• ${x}`}</Text>)}</Card>
      <SectionTitle>{c.wMotiv}</SectionTitle>
      <Card>{[c.motiv1, c.motiv2, c.motiv3].map((x) => <Text key={x} style={styles.body}>{x}</Text>)}</Card>
      <SectionTitle>{c.wTestimonies}</SectionTitle>
      <Card><Text style={styles.muted}>{c.wTestimoniesEmpty}</Text></Card>
    </Screen>
  );
}
