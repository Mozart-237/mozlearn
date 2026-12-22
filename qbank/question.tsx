import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import RichText from '../../components/content/RichText';
import SolutionBlock from '../../components/content/SolutionBlock';
import ReportButton from '../../components/content/ReportButton';
import { useApp } from '../../state/AppContext';
import type { QuestionData } from '../../features/content/questions';
import { loadQuestionsByIds } from '../../features/mock/repository';
import { getQuality, listVersions, loadCalibration, toggleFavorite, type QualityInfo, type VersionRow } from '../../features/qbank/repository';
import type { Calibration } from '../../features/qbank/filters';
import { fmtDate } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  lineLabel: { color: colors.muted, fontSize: font.small, flex: 1, marginEnd: spacing.sm },
  lineValue: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  ver: { marginBottom: spacing.sm },
  verHead: { color: colors.text, fontSize: font.small, fontWeight: '800' },
}));

export default function QBankQuestion() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [q, setQ] = useState<QuestionData | null | undefined>(undefined);
  const [quality, setQuality] = useState<QualityInfo | null>(null);
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [cal, setCal] = useState<Calibration | null>(null);
  const [fav, setFav] = useState(false);

  const load = useCallback(() => {
    if (!db || !id) return;
    Promise.all([loadQuestionsByIds(db, [id], lang), getQuality(db, id), listVersions(db, id, lang), loadCalibration(db, id), db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM bookmarks WHERE entity = 'question' AND entity_id = ?", [id])])
      .then(([qs, ql, vs, cl, f]) => {
        setQ(qs[0] ?? null);
        setQuality(ql);
        setVersions(vs);
        setCal(cl);
        setFav((f?.n ?? 0) > 0);
      })
      .catch(() => setQ(null));
  }, [db, id, lang]);
  useEffect(load, [load]);

  const header = <ScreenHeader title={c.questionDetail} onBack={() => router.back()} backLabel={t.common.back} />;
  if (q === undefined) {
    return (
      <Screen>
        {header}
        <Skeleton height={200} radiusSize={20} />
      </Screen>
    );
  }
  if (q === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  const onFav = async () => {
    if (!db) return;
    setFav(await toggleFavorite(db, q.id).catch(() => fav));
  };

  return (
    <Screen>
      {header}
      <View style={styles.pills}>
        <Pill label={`${c.difficulty} ${q.difficulty}/5`} tone="primary" />
        {quality ? <Pill label={c.status[quality.status]} tone={quality.status === 'approved' ? 'success' : quality.status === 'needs_fix' ? 'danger' : 'warning'} /> : null}
        {quality ? <Pill label={`${c.version} ${quality.version}`} tone="primary" /> : null}
        {!q.reviewed ? <Pill label={t.study.unreviewedShort} tone="warning" /> : null}
      </View>
      <Card>
        <RichText source={q.statement} />
        <SolutionBlock q={q} />
        <ReportButton questionId={q.id} />
      </Card>
      <View style={{ marginTop: spacing.md }}>
        <Button label={fav ? c.unfavorite : c.favorite} icon={fav ? 'star' : 'star-outline'} variant={fav ? 'brand' : 'secondary'} fullWidth onPress={onFav} />
      </View>

      <SectionTitle>{c.calibrationTitle}</SectionTitle>
      <Card>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.declaredDifficulty}</Text>
          <Text style={styles.lineValue}>{q.difficulty}/5</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{c.yourAttempts}</Text>
          <Text style={styles.lineValue}>
            {cal?.samples ?? 0}
            {cal?.successRate != null ? ` · ${Math.round(cal.successRate * 100)} %` : ''}
          </Text>
        </View>
        {cal?.observed != null ? (
          <View style={styles.line}>
            <Text style={styles.lineLabel}>{c.observedDifficulty}</Text>
            <Text style={styles.lineValue}>{cal.observed}/5{cal.mismatch ? ` · ${c.mismatch}` : ''}</Text>
          </View>
        ) : (
          <Text style={styles.muted}>{c.calibrationNotEnough}</Text>
        )}
        <Text style={[styles.muted, { marginTop: spacing.sm }]}>{c.calibrationLocal}</Text>
      </Card>

      <SectionTitle>{c.versionsTitle}</SectionTitle>
      {quality?.note ? <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{c.lastNote} : {quality.note}</Text> : null}
      {versions.length === 0 ? (
        <Card>
          <Text style={styles.muted}>{c.noVersions}</Text>
        </Card>
      ) : (
        versions.map((v) => (
          <Card key={v.version} style={styles.ver}>
            <Text style={styles.verHead}>
              {c.version} {v.version} · {fmtDate(v.createdAt, lang)}
            </Text>
            {v.note ? <Text style={styles.muted}>{v.note}</Text> : null}
            <Text style={styles.muted} numberOfLines={3}>{v.statement}</Text>
          </Card>
        ))
      )}
    </Screen>
  );
}
