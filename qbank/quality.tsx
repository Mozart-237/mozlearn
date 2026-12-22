import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, ListItem, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listOpenReports, qualityOverview, type OpenReport } from '../../features/qbank/repository';
import { QUALITY_STATUSES } from '../../features/qbank/filters';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  note: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  lineLabel: { color: colors.muted, fontSize: font.small },
  lineValue: { color: colors.text, fontSize: font.small, fontWeight: '800' },
}));

// Qualité des questions : état de relecture de la banque et signalements de l'élève.
export default function QBankQuality() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const [ov, setOv] = useState<Awaited<ReturnType<typeof qualityOverview>> | null>(null);
  const [reports, setReports] = useState<OpenReport[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!db) return;
    Promise.all([qualityOverview(db), listOpenReports(db, lang)])
      .then(([o, r]) => {
        setOv(o);
        setReports(r);
      })
      .catch(() => setFailed(true));
  }, [db, lang]);

  const header = <ScreenHeader title={c.qualityTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }
  if (!ov) {
    return (
      <Screen>
        {header}
        <Skeleton height={160} radiusSize={20} />
      </Screen>
    );
  }
  return (
    <Screen>
      {header}
      <Text style={styles.note}>{c.qualityIntro}</Text>
      <Card>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.reviewedShare}</Text>
          <Text style={styles.lineValue}>{ov.reviewed} / {ov.total}</Text>
        </View>
        <ProgressBar value={ov.total ? ov.reviewed / ov.total : 0} height={8} color={colors.success} />
        <View style={{ height: spacing.md }} />
        {QUALITY_STATUSES.map((s) => (
          <View key={s} style={styles.line}>
            <Text style={styles.lineLabel}>{c.status[s]}</Text>
            <Text style={styles.lineValue}>{ov.byStatus[s] ?? 0}</Text>
          </View>
        ))}
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.openReports}</Text>
          <Text style={styles.lineValue}>{ov.openReports}</Text>
        </View>
      </Card>
      <SectionTitle>{c.yourReports}</SectionTitle>
      {reports.length === 0 ? (
        <StateView kind="empty" title={c.noReports} body={c.noReportsBody} />
      ) : (
        reports.map((r, i) => (
          <ListItem
            key={r.id}
            index={i}
            title={r.statement.replace(/\s+/g, ' ').slice(0, 80)}
            subtitle={`${c.reportReason[r.reason as keyof typeof c.reportReason] ?? r.reason}${r.message ? ` · ${r.message}` : ''}`}
            icon="flag-outline"
            tone="warning"
            onPress={() => router.push({ pathname: '/qbank/question', params: { id: r.questionId } })}
          />
        ))
      )}
    </Screen>
  );
}
