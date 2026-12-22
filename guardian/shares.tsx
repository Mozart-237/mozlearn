import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, SectionTitle, Skeleton, Toggle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { buildWeeklyReport, getLink, getShares, listAudit, requireUser, setShare, type WeeklyReport } from '../../features/guardian/repository';
import { SCOPES, type Scope } from '../../features/guardian/logic';
import { auditText, dateText, deniedText } from '../../features/guardian/labels';
import { fill } from '../../features/community/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function SharesScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const { link } = useLocalSearchParams<{ link?: string }>();
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!); const l = link ? await getLink(db!, link) : null;
    return { l: l && l.childId === u ? l : null, shares: l ? await getShares(db!, l.id) : null, log: await listAudit(db!, u, 'guardian', 20) };
  }, [db, link]);
  const [report, setReport] = useState<WeeklyReport | null>(null); const [err, setErr] = useState(''); const [empty, setEmpty] = useState(false);
  const header = <ScreenHeader title={c.sTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  if (!data.l || !data.shares) return (<Screen>{header}<StateView kind="empty" title={c.gEmpty} /></Screen>);
  const l = data.l; const shares = data.shares;
  const sub: Record<Scope, [string, string]> = { progress: [c.sProgress, c.sProgressSub], time: [c.sTime, c.sTimeSub], weekly_report: [c.sWeekly, c.sWeeklySub], alerts: [c.sAlerts, c.sAlertsSub] };
  const toggle = async (s: Scope, v: boolean) => { const r = await setShare(db!, l.id, s, v); setErr(r.ok ? '' : deniedText(t, r.reason)); setReport(null); reload(); };
  const show = async () => {
    const r = await buildWeeklyReport(db!, l.id);
    if (!r.ok) { setReport(null); setEmpty(r.reason === 'not_shared'); setErr(r.reason === 'not_shared' ? '' : deniedText(t, r.reason)); return; }
    setErr(''); setEmpty(false); setReport(r.report); reload();
  };
  const p = report?.shared.progress; const tm = report?.shared.time;
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.sIntro}</Text>
      {SCOPES.map((s) => (
        <Card key={s}><Toggle value={shares[s]} onChange={(v) => toggle(s, v)} label={sub[s][0]} /><Text style={styles.muted}>{sub[s][1]}</Text></Card>
      ))}
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      <View style={styles.gap}>
        <SectionTitle>{c.sReport}</SectionTitle>
        <Text style={styles.muted}>{c.sReadOnly}</Text>
        <Button label={c.sReportBuild} onPress={show} />
        {empty ? <StateView kind="empty" title={c.sReportEmpty} /> : null}
        {report ? (
          <Card>
            <Text style={styles.muted}>{fill(c.sPeriod, { a: report.startDay, b: report.endDay })}</Text>
            {p ? (<>
              <Text style={styles.body}>{fill(c.sAnswered, { n: p.answered })}</Text>
              <Text style={styles.body}>{p.accuracyPct === null ? c.sNoAccuracy : fill(c.sAccuracy, { p: p.accuracyPct })}</Text>
              <Text style={styles.body}>{fill(c.sLessons, { n: p.lessonsDone })}</Text>
              <Text style={styles.body}>{fill(c.sCards, { n: p.cardsReviewed })}</Text>
              <Text style={styles.body}>{fill(c.sDays, { n: p.activeDays })}</Text>
            </>) : null}
            {tm ? <Text style={styles.body}>{fill(c.sMinutes, { n: tm.studyMin })}</Text> : null}
          </Card>
        ) : null}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.sJournal}</SectionTitle>
        {data.log.length === 0 ? <StateView kind="empty" title={c.sJournalEmpty} /> : data.log.map((a) => (
          <Text key={a.id} style={styles.muted}>{`${dateText(a.at)} · ${auditText(t, a.domain, a.action)}`}</Text>
        ))}
      </View>
    </Screen>
  );
}
