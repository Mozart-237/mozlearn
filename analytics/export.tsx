import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { buildStudyExport, exportCsv, type StudyExport } from '../../features/analytics/export';
import { track } from '../../features/analytics/events';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
}));
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export default function ExportScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const [data, setData] = useState<StudyExport | null>(null);
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false);
  const build = async () => { if (!db) return; setBusy(true); setFailed(false); try { setData(await buildStudyExport(db, lang)); } catch { setFailed(true); } finally { setBusy(false); } };
  const share = (message: string) => { void Share.share({ message }).catch(() => undefined); if (db) void track(db, 'export_done'); };
  const header = <ScreenHeader title={c.xTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.xIntro}</Text>
      <View style={styles.row}><Button label={c.xBuild} onPress={build} disabled={busy} /></View>
      {busy ? <Skeleton height={80} radiusSize={16} /> : null}
      {failed ? <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={build} /> : null}
      {data ? (
        <Card>
          <Text style={styles.title}>{fill(c.xCounts, { days: data.daily.length, goals: data.goals.length, reports: data.reports.length })}</Text>
          <View style={styles.row}>
            <Button label={c.xJson} onPress={() => share(JSON.stringify(data, null, 2))} />
            <Button label={c.xCsv} variant="secondary" onPress={() => share(exportCsv(data))} />
          </View>
          <Text style={styles.muted}>{c.xNote}</Text>
        </Card>
      ) : null}
    </Screen>
  );
}
