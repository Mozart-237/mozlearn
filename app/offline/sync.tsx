import React, { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadSyncStatus, type SyncStatusReport } from '../../features/offline/syncStatus';
import { classifyQuality, isUnmetered, resolveMode, shouldSyncNow } from '../../features/offline/mode';
import { getNetworkSample } from '../../features/offline/network';
import { loadSettings } from '../../features/offline/settings';
import { formatBytes, formatDate } from '../../features/offline/format';
import { fill } from '../../features/offline/text';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function SyncStatusScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const m = t.wp_h;
  const [report, setReport] = useState<SyncStatusReport | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      const r = await loadSyncStatus(db);
      setReport(r);
      const [s, net] = await Promise.all([loadSettings(db), getNetworkSample()]);
      const quality = classifyQuality(net);
      const mode = resolveMode({ dataSaver: s.dataSaver, lowPower: s.lowPower, quality, metered: !isUnmetered(net) && net.online, sessionMinutes: 0 });
      const d = shouldSyncNow({ pending: r.pending - r.stuck, online: net.online, unmetered: isUnmetered(net), quality, syncWifiOnly: s.syncWifiOnly, deferUploads: mode.deferUploads });
      const map = { ok: m.rOk, offline: m.rOffline, wifi_only: m.rWifi, deferred_poor_network: m.rPoor, nothing_pending: m.rNothing } as const;
      setReason(map[d.reason]);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [db, m]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen>
      <ScreenHeader title={m.syncTitle} onBack={() => router.back()} backLabel={t.common.back} />
      {failed ? (
        <StateView kind="error" title={m.errorTitle} actionLabel={m.retry} onAction={load} />
      ) : !report ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : (
        <>
          <Card>
            <Text style={styles.big}>{report.lastSyncAt ? fill(m.syncLast, { date: formatDate(report.lastSyncAt, lang) }) : m.syncNever}</Text>
            <Text style={styles.hint}>{fill(m.syncPending, { n: report.pending })}</Text>
            {report.stuck > 0 ? <Text style={styles.warn}>{fill(m.syncStuck, { n: report.stuck })}</Text> : null}
            {report.pending > 0 ? <Text style={styles.hint}>{fill(m.syncApprox, { size: formatBytes(report.approxUploadBytes, lang) })}</Text> : null}
            {reason ? <Text style={styles.hint}>{fill(m.syncDecision, { reason })}</Text> : null}
          </Card>
          <Text style={styles.note}>{m.syncNote}</Text>

          {report.pending === 0 ? (
            <StateView kind="empty" title={m.syncEmptyTitle} body={m.syncEmptyBody} />
          ) : (
            <>
              <SectionTitle>{m.hubSyncSub}</SectionTitle>
              {report.items.map((i, idx) => (
                <ListItem
                  key={i.id}
                  index={idx}
                  title={`${i.entity} · ${i.op}`}
                  subtitle={[formatDate(i.createdAt, lang), fill(m.syncAttempts, { n: i.attempts }), i.lastError].filter(Boolean).join(' · ')}
                  icon={i.stuck ? 'alert-circle-outline' : 'time-outline'}
                  tone={i.stuck ? 'danger' : 'primary'}
                />
              ))}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  big: { color: colors.text, fontSize: font.subtitle, fontWeight: '800', marginBottom: spacing.xs },
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  warn: { color: colors.danger, fontSize: font.small, fontWeight: '700', marginTop: spacing.xs },
  note: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginVertical: spacing.md },
}));
