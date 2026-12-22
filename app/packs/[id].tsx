import React, { useCallback, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { errorText, statusText, usePackManager } from '../../features/packs/useManager';
import { PackError, type PackRow } from '../../features/packs/types';
import { formatBytes, formatDate } from '../../features/offline/format';
import { fill } from '../../features/offline/text';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { getPackRow } from '../../features/packs/repository';

type Est = { totalBytes: number; bytesToFetch: number; fits: boolean; freeUnderCap: number };

export default function PackDetailScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const manager = usePackManager();
  const m = t.wp_h;
  const { id } = useLocalSearchParams<{ id: string }>();
  const [row, setRow] = useState<PackRow | null | undefined>(undefined);
  const [est, setEst] = useState<Est | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const last = useRef(0);

  const reload = useCallback(async () => {
    if (!db || !id) return;
    try {
      setRow(await getPackRow(db, id));
    } catch {
      setRow(null);
    }
  }, [db, id]);

  useFocusEffect(
    useCallback(() => {
      if (!manager || !id) return;
      manager.d.onProgress = () => {
        if (Date.now() - last.current > 300) {
          last.current = Date.now();
          void reload();
        }
      };
      void reload();
      manager.estimate(id).then(setEst).catch(() => setEst(null));
      return () => { manager.d.onProgress = undefined; };
    }, [manager, id, reload]),
  );

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setMessage(errorText(t, e instanceof PackError ? e.code : 'transport'));
    } finally {
      setBusy(false);
      await reload();
      if (manager && id) manager.estimate(id).then(setEst).catch(() => undefined);
    }
  };

  if (row === undefined) {
    return (
      <Screen>
        <ScreenHeader title={m.detailTitle} onBack={() => router.back()} backLabel={t.common.back} />
        <Skeleton height={120} radiusSize={16} />
      </Screen>
    );
  }
  if (row === null || !manager || !id) {
    return (
      <Screen>
        <ScreenHeader title={m.detailTitle} onBack={() => router.back()} backLabel={t.common.back} />
        <StateView kind="error" title={m.detailNotFound} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  const includeLabel: Record<string, string> = {
    lessons: m.incLessons, qcm: m.incQcm, flashcards: m.incFlashcards, annales: m.incAnnales,
    corrections: m.incCorrections, mindmaps: m.incMindmaps, media: m.incMedia,
  };
  const installed = row.localVersion !== null;
  const active = row.status === 'downloading';

  const confirmDelete = () =>
    Alert.alert(m.deleteTitle, fill(m.deleteBody, { size: formatBytes(row.diskBytes, lang) }), [
      { text: m.actCancel, style: 'cancel' },
      { text: m.actDelete, style: 'destructive', onPress: () => run(async () => { await manager.remove(row.id); }) },
    ]);

  const preview = () => run(async () => {
    const bytes = await manager.readOnline(row.id, 'pack.json');
    setMessage(fill(m.viewOnlineOk, { size: formatBytes(bytes.length, lang) }));
  });

  const field = (label: string, value: string) => (
    <View style={styles.field} key={label} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );

  return (
    <Screen>
      <ScreenHeader title={row.title} subtitle={statusText(t, row)} onBack={() => router.back()} backLabel={t.common.back} />
      {row.simulation ? <View style={styles.pills}><Pill label={m.simTag} tone="warning" icon="flask-outline" /></View> : null}

      {active || (row.status === 'queued' && row.progress > 0) ? <ProgressBar value={row.progress} style={styles.gap} /> : null}

      <Card>
        {field(m.fVersion, String(row.version))}
        {installed ? field(m.fLocalVersion, String(row.localVersion)) : null}
        {field(m.fSize, formatBytes(row.sizeBytes, lang))}
        {field(m.fLang, row.lang.toUpperCase())}
        {row.updatedAt ? field(m.fDate, formatDate(row.updatedAt, lang)) : null}
        {row.stars > 0 ? field(m.fPriority, fill(m.fStars, { n: row.stars })) : null}
        {installed ? field(m.fLastUsed, row.lastUsedAt ? formatDate(row.lastUsedAt, lang) : m.fNever) : null}
        {row.checksum ? field(m.fChecksum, `${row.checksum.slice(0, 16)}…`) : null}
      </Card>

      {row.includes.length > 0 ? (
        <>
          <SectionTitle>{m.fIncludes}</SectionTitle>
          <View style={styles.pills}>
            {row.includes.map((c) => <Pill key={c} label={includeLabel[c] ?? c} tone="primary" />)}
          </View>
        </>
      ) : null}

      {est && !installed ? (
        <Text style={styles.hint}>
          {fill(m.estimateLine, { fetch: formatBytes(est.bytesToFetch, lang), total: formatBytes(est.totalBytes, lang) })}
          {!est.fits ? `\n${fill(m.estimateNoFit, { free: formatBytes(est.freeUnderCap, lang) })}` : ''}
        </Text>
      ) : null}
      {est && row.status === 'outdated' ? (
        <Text style={styles.hint}>{fill(m.estimateLine, { fetch: formatBytes(est.bytesToFetch, lang), total: formatBytes(est.totalBytes, lang) })}</Text>
      ) : null}
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}
      {row.status === 'failed' && row.error && !message ? <Text style={styles.error}>{errorText(t, row.error)}</Text> : null}

      <View style={styles.actions}>
        {active ? (
          <Button label={m.actPause} icon="pause-outline" variant="secondary" onPress={() => manager.pause(row.id)} fullWidth />
        ) : row.status === 'ready' && row.error === 'import_failed' ? (
          <Button label={m.importRetry} icon="refresh-outline" onPress={() => run(() => manager.reimport(row.id))} loading={busy} fullWidth />
        ) : row.status === 'ready' ? null : (
          <Button
            label={row.paused ? m.actResume : row.status === 'outdated' ? m.actUpdate : row.status === 'failed' ? m.retry : m.actDownload}
            icon="cloud-download-outline"
            onPress={() => run(() => manager.download(row.id))}
            loading={busy}
            fullWidth
          />
        )}
        {installed ? (
          <Button label={m.actDelete} icon="trash-outline" variant="danger" onPress={confirmDelete} disabled={busy || active} fullWidth style={styles.gapTop} />
        ) : null}
      </View>

      {!installed ? (
        <>
          <SectionTitle>{m.viewOnlineTitle}</SectionTitle>
          <Text style={styles.hint}>{m.viewOnlineBody}</Text>
          <Button label={m.viewOnlineAction} icon="eye-outline" variant="secondary" onPress={preview} disabled={busy} fullWidth style={styles.gapTop} />
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  gap: { marginBottom: spacing.md },
  gapTop: { marginTop: spacing.sm },
  field: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, minHeight: 44, alignItems: 'center' },
  fieldLabel: { color: colors.muted, fontSize: font.small, flex: 1 },
  fieldValue: { color: colors.text, fontSize: font.body, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.md },
  message: { color: colors.primary, fontSize: font.small, marginTop: spacing.md, lineHeight: 20 },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.md, lineHeight: 20 },
  actions: { marginTop: spacing.lg },
}));
