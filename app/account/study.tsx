import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Chip, SectionTitle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import {
  DATA_BUDGETS, DAYS, DEVICES, NETWORKS, POWER, SCORE_SCALES, SLOTS, adaptationsFor, availabilitySummary, checkTarget, toggleSlot,
  type Adaptation, type Availability, type Constraints, type Slot, type TargetKind,
} from '../../features/identity/studyPrefs';
import { loadExtra, saveAvailability, saveConstraints, saveTarget } from '../../features/identity/repository';
import { fill, useIdentity } from '../../features/identity/ui';
import { MIN_TOUCH, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700', marginBottom: spacing.sm, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  gridRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  day: { width: 56, color: colors.text, fontSize: font.small, fontWeight: '700' },
  slot: { flex: 1, minHeight: MIN_TOUCH, marginEnd: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  slotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  slotTextOn: { color: colors.onPrimary },
  head: { flexDirection: 'row', marginStart: 56, marginBottom: 4 },
  headText: { flex: 1, color: colors.muted, fontSize: font.caption, textAlign: 'center', marginEnd: 6 },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  bullet: { color: colors.text, fontSize: font.small, lineHeight: 20, marginTop: 4 },
}));

export default function StudyScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { db, userId, loaded } = useIdentity();
  const m = t.wp_a1;
  const [ready, setReady] = useState(false);
  const [cons, setCons] = useState<Constraints>({ network: null, device: null, data: null, power: null });
  const [av, setAv] = useState<Availability>({});
  const [kind, setKind] = useState<TargetKind>('score');
  const [scale, setScale] = useState<number>(20);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!db || !userId) return;
    loadExtra(db, userId)
      .then((x) => {
        setCons(x.constraints); setAv(x.availability);
        if (x.target) { setKind(x.target.kind); setValue(String(x.target.value)); if (x.target.scale) setScale(x.target.scale); }
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [db, userId]);

  const header = <ScreenHeader title={m.studyTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || !ready) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId) return <Screen>{header}<Note tone="warning" text={m.needProfile} /></Screen>;

  const dayNames = [m.dMon, m.dTue, m.dWed, m.dThu, m.dFri, m.dSat, m.dSun];
  const slotNames: Record<Slot, string> = { morning: m.slotMorning, afternoon: m.slotAfternoon, evening: m.slotEvening, night: m.slotNight };
  const adaptNames: Record<Adaptation, string> = {
    downloadFirst: m.adaptDownload, wifiOnlyDownloads: m.adaptWifi, lightAnimations: m.adaptLight, shortSessions: m.adaptShort, autoSave: m.adaptAutosave,
  };
  const optionLabel: Record<string, string> = {
    good: m.netGood, unstable: m.netUnstable, rare: m.netRare, recent: m.devRecent, basic: m.devBasic, shared: m.devShared,
    free: m.dataFree, limited: m.dataLimited, wifi_only: m.dataWifi, stable: m.powerStable, cuts: m.powerCuts,
  };

  const setC = (patch: Partial<Constraints>) => { setCons({ ...cons, ...patch }); setSaved(false); };
  const pickRow = <K extends keyof Constraints>(label: string, key: K, list: readonly NonNullable<Constraints[K]>[]) => (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {list.map((o) => (
          <Chip key={o} label={optionLabel[o]} selected={cons[key] === o} onPress={() => setC({ [key]: cons[key] === o ? null : o } as Partial<Constraints>)} />
        ))}
      </View>
    </View>
  );

  const save = async () => {
    setError(null); setSaved(false);
    try {
      let target = null;
      if (value.trim()) {
        const c = checkTarget(kind, value, scale);
        if (!c.ok) { setError(c.reason === 'number' ? m.targetNumber : m.targetRange); return; }
        target = c.target;
      }
      await saveConstraints(db, userId, cons);
      await saveAvailability(db, userId, av);
      await saveTarget(db, userId, target);
      setSaved(true);
    } catch { setError(m.errUnknown); }
  };

  const sum = availabilitySummary(av);
  const adaptations = adaptationsFor(cons);

  return (
    <Screen>
      {header}
      <Intro text={m.studyIntro} />

      <SectionTitle>{m.constraintsSection}</SectionTitle>
      <Card>
        {pickRow(m.networkLabel, 'network', NETWORKS)}
        {pickRow(m.deviceLabel, 'device', DEVICES)}
        {pickRow(m.dataLabel, 'data', DATA_BUDGETS)}
        {pickRow(m.powerLabel, 'power', POWER)}
      </Card>
      {adaptations.length > 0 ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={styles.label}>{m.adaptTitle}</Text>
          {adaptations.map((a) => <Text key={a} style={styles.bullet}>{`• ${adaptNames[a]}`}</Text>)}
        </Card>
      ) : null}

      <SectionTitle>{m.availabilitySection}</SectionTitle>
      <Text style={styles.label}>{m.availabilityHint}</Text>
      <View style={styles.head}>{SLOTS.map((s) => <Text key={s} style={styles.headText} numberOfLines={1}>{slotNames[s]}</Text>)}</View>
      {DAYS.map((d) => (
        <View key={d} style={styles.gridRow}>
          <Text style={styles.day}>{dayNames[d]}</Text>
          {SLOTS.map((s) => {
            const on = (av[d] ?? []).includes(s);
            return (
              <Pressable key={s} onPress={() => { setAv(toggleSlot(av, d, s)); setSaved(false); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${dayNames[d]}, ${slotNames[s]}`} style={[styles.slot, on && styles.slotOn]}>
                <Text style={[styles.slotText, on && styles.slotTextOn]}>{on ? '✓' : ''}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text style={styles.label}>{fill(m.availabilitySummary, { days: sum.days, slots: sum.slots })}</Text>

      <SectionTitle>{m.targetSection}</SectionTitle>
      <Card>
        <View style={styles.row}>
          <Chip label={m.targetScore} selected={kind === 'score'} onPress={() => { setKind('score'); setSaved(false); }} />
          <Chip label={m.targetRank} selected={kind === 'rank'} onPress={() => { setKind('rank'); setSaved(false); }} />
        </View>
        {kind === 'score' ? (
          <View>
            <Text style={styles.label}>{m.targetScale}</Text>
            <View style={styles.row}>{SCORE_SCALES.map((s) => <Chip key={s} label={`/${s}`} selected={scale === s} onPress={() => { setScale(s); setSaved(false); }} />)}</View>
          </View>
        ) : null}
        <Input label={kind === 'score' ? m.targetScoreLabel : m.targetRankLabel} icon="trophy-outline" value={value} onChangeText={(v) => { setValue(v); setSaved(false); }} keyboardType="decimal-pad" maxLength={9} accessibilityLabel={kind === 'score' ? m.targetScoreLabel : m.targetRankLabel} error={error ?? undefined} />
        <Text style={styles.label}>{m.targetHonest}</Text>
      </Card>

      <View style={{ height: spacing.lg }} />
      <Button label={t.common.save} onPress={save} fullWidth />
      {saved ? <Text style={styles.ok} accessibilityLiveRegion="polite">{m.saved}</Text> : null}
    </Screen>
  );
}
