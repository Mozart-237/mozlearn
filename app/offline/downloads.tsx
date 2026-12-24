import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, ProgressBar, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import { useApp } from '../../state/AppContext';
import { usePackManager, errorText, statusText } from '../../features/packs/useManager';
import type { PackRow } from '../../features/packs/types';
import { PackError } from '../../features/packs/types';
import { formatBytes } from '../../features/offline/format';
import { fill } from '../../features/offline/text';
import { loadSettings, saveSetting } from '../../features/offline/settings';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type Gauge = { packsBytes: number; cacheBytes: number; usedBytes: number; capBytes: number; ratio: number };

export default function DownloadsScreen() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const manager = usePackManager();
  const m = t.wp_h;
  const [rows, setRows] = useState<PackRow[] | null>(null);
  const [gauge, setGauge] = useState<Gauge | null>(null);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const last = useRef(0);

  const reload = useCallback(async () => {
    if (!manager || !db) return;
    try {
      setRows(await manager.list());
      setGauge(await manager.gauge());
      setWifiOnly((await loadSettings(db)).wifiOnly);
      setFailed(false);
    } catch {
      setFailed(true);
      setRows([]);
    }
  }, [manager, db]);

  useFocusEffect(
    useCallback(() => {
      if (!manager) return;
      manager.d.onProgress = () => {
        const now = Date.now();
        if (now - last.current > 400) {
          last.current = now;
          void reload();
        }
      };
      void manager.recoverInterrupted().then(reload);
      return () => {
        if (manager) manager.d.onProgress = undefined;
      };
    }, [manager, reload]),
  );

  // premier chargement : si le catalogue local est vide, tenter de le récupérer (simulation ou serveur)
  useEffect(() => {
    if (manager && rows && rows.length === 0 && !failed) {
      manager.refreshCatalog().then(reload).catch(() => undefined);
    }
  }, [manager, rows, failed, reload]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setMessage(errorText(t, e instanceof PackError ? e.code : 'transport'));
    } finally {
      setBusy(false);
      void reload();
    }
  };

  const refresh = () => run(async () => { await manager!.refreshCatalog(); });
  const checkUpdates = () => run(async () => { await manager!.checkUpdates(); });
  const queueExam = () => run(async () => {
    const chosen = db ? (await loadSettings(db)).chosenExamId : null;
    const targets = (rows ?? []).filter((r) => r.status === 'none' && (!chosen || r.examId === chosen));
    for (const r of targets) await manager!.enqueue(r.id);
    const res = await manager!.runQueue();
    if (res.failed[0]) throw new PackError(res.failed[0].code as never);
  });
  const cleanup = () => run(async () => {
    const need = gauge ? Math.max(1, gauge.usedBytes - Math.floor(gauge.capBytes * 0.7)) : 1;
    const cands = await manager!.cleanupCandidates(Math.min(need, gauge?.packsBytes ?? 1));
    if (cands.length === 0) { setMessage(m.cleanupNone); return; }
    const size = cands.reduce((s, c) => s + c.diskBytes, 0);
    await manager!.cleanup(cands, () => new Promise<boolean>((resolve) => {
      Alert.alert(m.cleanupTitle, `${m.cleanupBody}\n${cands.map((c) => c.title).join('\n')}\n\n${fill(m.cleanupAsk, { n: cands.length, size: formatBytes(size, lang) })}`, [
        { text: m.actCancel, style: 'cancel', onPress: () => resolve(false) },
        { text: m.actConfirm, style: 'destructive', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    }));
  });
  const toggleWifi = async (v: boolean) => {
    if (!db) return;
    setWifiOnly(v);
    await saveSetting(db, 'wifiOnly', v);
  };

  const installed = (rows ?? []).filter((r) => r.localVersion !== null || r.status === 'downloading' || r.status === 'queued');
  const available = (rows ?? []).filter((r) => !installed.includes(r));
  const simulated = (rows ?? []).some((r) => r.simulation);

  const renderRow = (r: PackRow, i: number) => (
    <ListItem
      key={r.id}
      index={i}
      title={r.title}
      subtitle={`${statusText(t, r)} · ${formatBytes(r.sizeBytes, lang)}`}
      icon={r.status === 'ready' ? 'checkmark-circle' : r.status === 'outdated' ? 'refresh-circle-outline' : 'cloud-download-outline'}
      tone={r.status === 'ready' ? 'success' : r.status === 'failed' ? 'danger' : r.status === 'outdated' ? 'warning' : 'primary'}
      progress={r.status === 'downloading' || (r.status === 'queued' && r.progress > 0) ? r.progress : undefined}
      right={r.simulation ? <Pill label={m.simTag} tone="warning" /> : undefined}
      onPress={() => router.push({ pathname: '/packs/[id]', params: { id: r.id } })}
    />
  );

  return (
    <Screen>
      <ScreenHeader title={m.dlTitle} subtitle={m.dlIntro} onBack={() => router.back()} backLabel={t.common.back} />

      {simulated ? (
        <Card style={styles.sim} accessibilityLabel={m.simBanner}>
          <Text style={styles.simText}>{m.simBanner}</Text>
        </Card>
      ) : null}

      <SectionTitle>{m.gaugeTitle}</SectionTitle>
      <Card>
        {gauge ? (
          <View>
            <Text style={styles.big}>{fill(m.gaugeLine, { used: formatBytes(gauge.usedBytes, lang), cap: formatBytes(gauge.capBytes, lang) })}</Text>
            <View style={{ alignItems: 'center', marginVertical: spacing.sm }}><AnimatedSun size={120} half target={Math.round(Math.min(1, gauge.ratio) * 7)} color={gauge.ratio > 0.9 ? colors.danger : colors.green} /></View>
            <ProgressBar value={gauge.ratio} color={gauge.ratio > 0.9 ? colors.danger : colors.primary} style={styles.gap} />
            <Text style={styles.hint}>{fill(m.gaugePacks, { size: formatBytes(gauge.packsBytes, lang) })} · {fill(m.gaugeCache, { size: formatBytes(gauge.cacheBytes, lang) })}</Text>
          </View>
        ) : (
          <Skeleton height={48} radiusSize={12} />
        )}
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>{m.wifiOnly}</Text>
          <Toggle value={wifiOnly} onChange={toggleWifi} label={m.wifiOnly} />
        </View>
      </Card>

      <View style={styles.actions}>
        <Button label={m.actDownloadExam} icon="cloud-download-outline" onPress={queueExam} loading={busy} disabled={!rows?.length} fullWidth />
        <Button label={m.actCheckUpdates} icon="refresh-outline" variant="secondary" onPress={checkUpdates} disabled={busy} fullWidth style={styles.gapTop} />
        <Button label={m.cleanupAction} icon="trash-outline" variant="ghost" onPress={cleanup} disabled={busy} fullWidth style={styles.gapTop} />
      </View>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.error}>{message}</Text> : null}

      {rows === null ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : failed ? (
        <StateView kind="error" title={m.errorTitle} actionLabel={m.retry} onAction={reload} />
      ) : rows.length === 0 ? (
        <StateView kind="empty" title={m.emptyTitle} body={m.emptyBody} actionLabel={m.refresh} onAction={refresh} />
      ) : (
        <>
          {installed.length > 0 ? <SectionTitle>{m.installedTitle}</SectionTitle> : null}
          {installed.map(renderRow)}
          {available.length > 0 ? <SectionTitle>{m.catalogTitle}</SectionTitle> : null}
          {available.map(renderRow)}
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  big: { color: colors.text, fontSize: font.subtitle, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  gap: { marginVertical: spacing.sm },
  gapTop: { marginTop: spacing.sm },
  actions: { marginTop: spacing.lg, marginBottom: spacing.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, minHeight: 44 },
  toggleLabel: { color: colors.text, fontSize: font.body, flex: 1, marginEnd: spacing.md },
  sim: { backgroundColor: colors.warningSoft, borderColor: colors.warning, marginTop: spacing.md },
  simText: { color: colors.text, fontSize: font.small, lineHeight: 20 },
  error: { color: colors.danger, fontSize: font.small, marginBottom: spacing.md, lineHeight: 20 },
}));
