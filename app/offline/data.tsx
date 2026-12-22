import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Chip, Pill, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { classifyQuality, isUnmetered, resolveMode, type AppMode, type NetQuality, type NetSample } from '../../features/offline/mode';
import { getNetworkSample, watchNetworkSample } from '../../features/offline/network';
import { loadSettings, saveSetting, MB, type OfflineSettings, type Tri } from '../../features/offline/settings';
import { formatBytes, formatDate } from '../../features/offline/format';
import { fill } from '../../features/offline/text';
import { usageHistory } from '../../features/packs/repository';
import { usePackManager } from '../../features/packs/useManager';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const CAPS = [100, 250, 500, 1000, 2000];
const CACHE_CAPS = [20, 50, 100, 200];
const startedAt = Date.now();

export default function DataEnergyScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const manager = usePackManager();
  const m = t.wp_h;
  const [s, setS] = useState<OfflineSettings | null>(null);
  const [net, setNet] = useState<NetSample | null>(null);
  const [usage, setUsage] = useState<{ weekStart: string; down: number; up: number }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setS(await loadSettings(db));
      setUsage(await usageHistory(db, 6));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void load();
      void getNetworkSample().then(setNet).catch(() => undefined);
      const off = watchNetworkSample(setNet);
      return off;
    }, [load]),
  );

  const set = async <K extends 'capBytes' | 'cacheCapBytes' | 'wifiOnly' | 'dataSaver' | 'lowPower' | 'syncWifiOnly'>(k: K, v: OfflineSettings[K]) => {
    if (!db || !s) return;
    setS({ ...s, [k]: v });
    await saveSetting(db, k, v);
  };

  const quality: NetQuality = net ? classifyQuality(net) : 'offline';
  const mode: AppMode | null = s && net
    ? resolveMode({ dataSaver: s.dataSaver, lowPower: s.lowPower, quality, metered: !isUnmetered(net) && net.online, sessionMinutes: (Date.now() - startedAt) / 60000 })
    : null;
  const qLabel: Record<NetQuality, string> = { offline: m.qOffline, poor: m.qPoor, moderate: m.qModerate, good: m.qGood };
  const triLabel: Record<Tri, string> = { off: m.triOff, auto: m.triAuto, on: m.triOn };

  const tri = (value: Tri, onChange: (v: Tri) => void, label: string) => (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {(['off', 'auto', 'on'] as Tri[]).map((v) => (
        <Chip key={v} label={triLabel[v]} selected={value === v} onPress={() => onChange(v)} />
      ))}
    </View>
  );

  if (failed) {
    return (
      <Screen>
        <ScreenHeader title={m.setTitle} onBack={() => router.back()} backLabel={t.common.back} />
        <StateView kind="error" title={m.errorTitle} actionLabel={m.retry} onAction={load} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={m.setTitle} onBack={() => router.back()} backLabel={t.common.back} />
      {!s ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={90} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : (
        <>
          <SectionTitle>{m.netTitle}</SectionTitle>
          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.value}>{qLabel[quality]}</Text>
              <Pill label={qLabel[quality]} tone={quality === 'good' ? 'success' : quality === 'moderate' ? 'warning' : 'danger'} icon={quality === 'offline' ? 'cloud-offline-outline' : 'cellular-outline'} />
            </View>
            {net ? <Text style={styles.hint}>{fill(m.netType, { type: net.type })}{net.expensive ? ` · ${m.netMetered}` : ''}</Text> : null}
          </Card>

          <SectionTitle>{m.dsTitle}</SectionTitle>
          <Card>
            <Text style={styles.hint}>{m.dsHint}</Text>
            {tri(s.dataSaver, (v) => set('dataSaver', v), m.dsTitle)}
            {mode?.dataSaver ? <Text style={styles.active}>{mode.dataSaverAuto ? m.activeAuto : m.activeNow}</Text> : null}
          </Card>

          <SectionTitle>{m.lpTitle}</SectionTitle>
          <Card>
            <Text style={styles.hint}>{m.lpHint}</Text>
            {tri(s.lowPower, (v) => set('lowPower', v), m.lpTitle)}
            {mode?.lowPower ? <Text style={styles.active}>{mode.lowPowerAuto ? m.activeAuto : m.activeNow}</Text> : null}
          </Card>

          <Card style={styles.gapTop}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>{m.wifiOnly}</Text>
              <Toggle value={s.wifiOnly} onChange={(v) => set('wifiOnly', v)} label={m.wifiOnly} />
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>{m.syncWifiOnly}</Text>
              <Toggle value={s.syncWifiOnly} onChange={(v) => set('syncWifiOnly', v)} label={m.syncWifiOnly} />
            </View>
          </Card>

          <SectionTitle>{m.capTitle}</SectionTitle>
          <Card>
            <Text style={styles.hint}>{m.capHint}</Text>
            <View style={styles.chips}>
              {CAPS.map((mb) => (
                <Chip key={mb} label={formatBytes(mb * MB, lang)} selected={s.capBytes === mb * MB} onPress={() => set('capBytes', mb * MB)} />
              ))}
            </View>
          </Card>

          <SectionTitle>{m.cacheCapTitle}</SectionTitle>
          <Card>
            <View style={styles.chips}>
              {CACHE_CAPS.map((mb) => (
                <Chip key={mb} label={formatBytes(mb * MB, lang)} selected={s.cacheCapBytes === mb * MB} onPress={() => set('cacheCapBytes', mb * MB)} />
              ))}
            </View>
            <Button
              label={m.clearCache}
              icon="trash-outline"
              variant="secondary"
              onPress={async () => { await manager?.clearCache(); setNote(m.cacheCleared); }}
              style={styles.gapTop}
            />
            {note ? <Text accessibilityLiveRegion="polite" style={styles.active}>{note}</Text> : null}
          </Card>

          <SectionTitle>{m.usageTitle}</SectionTitle>
          <Card>
            {usage === null ? (
              <Skeleton height={40} />
            ) : usage.length === 0 ? (
              <Text style={styles.hint}>{m.usageEmpty}</Text>
            ) : (
              usage.map((u) => (
                <View key={u.weekStart} style={styles.usageRow} accessible>
                  <Text style={styles.label}>{fill(m.usageWeek, { date: formatDate(u.weekStart, lang) })}</Text>
                  <Text style={styles.hint}>{fill(m.usageLine, { down: formatBytes(u.down, lang), up: formatBytes(u.up, lang) })}</Text>
                </View>
              ))
            )}
            <Text style={styles.hint}>{m.usageNote}</Text>
          </Card>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  label: { color: colors.text, fontSize: font.body, flex: 1, marginEnd: spacing.md },
  value: { color: colors.text, fontSize: font.subtitle, fontWeight: '800' },
  active: { color: colors.success, fontSize: font.small, fontWeight: '700', marginTop: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  gapTop: { marginTop: spacing.md },
  usageRow: { paddingVertical: spacing.sm },
}));
