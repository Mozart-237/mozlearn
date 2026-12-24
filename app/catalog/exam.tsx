import React, { useCallback, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadExamSheet, setExamAlert, type EditionItem, type ExamSheet } from '../../features/catalog/repository';
import { formatAmount } from '../../features/catalog/deadlines';
import { phaseLine } from '../../features/catalog/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function ExamSheetScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [sheet, setSheet] = useState<ExamSheet | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!db || !id) return;
    try {
      setSheet(await loadExamSheet(db, id, lang));
    } catch {
      setSheet(null);
    }
  }, [db, id, lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const header = (
    <ScreenHeader title={sheet?.name ?? t.catalog.title} onBack={() => router.back()} backLabel={t.common.back} />
  );

  if (sheet === undefined) {
    return (
      <Screen>
        {header}
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={80} radiusSize={16} style={{ marginBottom: 10 }} />
        ))}
      </Screen>
    );
  }
  if (sheet === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.catalog.notFound} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  const c = t.catalog;
  const toggleAlert = async () => {
    if (!db) return;
    setBusy(true);
    setError(null);
    try {
      await setExamAlert(db, sheet.id, !sheet.subscribed);
      await load();
    } catch (e) {
      setError(e instanceof Error && e.message === 'no_user' ? c.alertNeedProfile : c.alertError);
    } finally {
      setBusy(false);
    }
  };

  const dateOrNone = (value: string | null) => value ?? c.notProvided;
  const editionBlock = (e: EditionItem, isCurrent: boolean) => (
    <Card key={e.id} style={styles.card}>
      <Text style={styles.cardTitle}>
        {e.year}
        {isCurrent ? ` · ${phaseLine(c, e.phase, null)}` : ''}
      </Text>
      <Text style={styles.row}>
        {c.registration} : {e.registrationOpen || e.registrationClose ? `${dateOrNone(e.registrationOpen)} → ${dateOrNone(e.registrationClose)}` : c.notProvided}
      </Text>
      <Text style={styles.row}>
        {c.examDate} : {dateOrNone(e.examDate)}
      </Text>
      <Text style={styles.row}>
        {c.fee} : {formatAmount(e.feeAmount, e.feeCurrency) ?? c.notProvided}
      </Text>
      <Text style={styles.row}>
        {c.places} : {e.places ?? c.notProvided}
      </Text>
    </Card>
  );

  return (
    <Screen>
      {header}
      <View style={{ alignItems: 'center', marginBottom: 8 }}><AnimatedSun size={96} half target={7} rays={7} /></View>

      {sheet.isExample ? (
        <Card style={styles.noticeInfo}>
          <Text style={styles.noticeInfoText}>{c.exampleBody}</Text>
        </Card>
      ) : !sheet.verified ? (
        <Card style={styles.noticeWarn}>
          <Text style={styles.noticeWarnText}>{c.unverifiedBody}</Text>
        </Card>
      ) : null}

      {sheet.institution ? (
        <Text style={styles.row}>
          {c.institution} : {sheet.institution}
        </Text>
      ) : null}
      {sheet.description ? <Text style={styles.desc}>{sheet.description}</Text> : null}

      <Button
        label={sheet.subscribed ? c.alertOff : c.alertOn}
        icon={sheet.subscribed ? 'notifications' : 'notifications-outline'}
        variant={sheet.subscribed ? 'secondary' : 'primary'}
        onPress={toggleAlert}
        loading={busy}
        fullWidth
        style={styles.cta}
      />
      <Text style={styles.hint}>{c.alertNote}</Text>
      <Button
        label={t.wp_b1.sheetTitle}
        variant="secondary"
        onPress={() => router.push({ pathname: '/catalog/sheet', params: { id } })}
        fullWidth
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <SectionTitle>{c.calendar}</SectionTitle>
      {sheet.editions.length === 0 ? (
        <Text style={styles.hint}>{c.noEdition}</Text>
      ) : (
        sheet.editions.map((e) => editionBlock(e, sheet.current?.id === e.id))
      )}

      <SectionTitle>{c.conditions}</SectionTitle>
      {sheet.conditions.length === 0 ? (
        <Text style={styles.hint}>{c.noRequirements}</Text>
      ) : (
        sheet.conditions.map((x) => (
          <Text key={x} style={styles.bullet}>
            • {x}
          </Text>
        ))
      )}

      <SectionTitle>{c.documents}</SectionTitle>
      {sheet.documents.length === 0 ? (
        <Text style={styles.hint}>{c.noRequirements}</Text>
      ) : (
        sheet.documents.map((x) => (
          <Text key={x} style={styles.bullet}>
            • {x}
          </Text>
        ))
      )}

      <SectionTitle>{c.papers}</SectionTitle>
      {sheet.papers.length === 0 ? (
        <Text style={styles.hint}>{c.noPapers}</Text>
      ) : (
        sheet.papers.map((p) => (
          <Card key={p.id} style={styles.card}>
            <Text style={styles.cardTitle}>{p.name}</Text>
            <Text style={styles.row}>
              {c.coefficient} {p.coefficient} · {c.formats[p.format]}
              {p.durationMin ? ` · ${p.durationMin} ${c.minutes}` : ''}
              {p.eliminatory ? ` · ${c.eliminatory}` : ''}
            </Text>
            <Text style={styles.row}>
              {c.scale} : /{p.maxScore} · {c.negative} : {p.negativeMarking > 0 ? `−${p.negativeMarking}` : c.noNegative}
            </Text>
          </Card>
        ))
      )}

      {sheet.officialSite ? (
        <View style={styles.cta}>
          <Button
            label={c.officialSite}
            icon="open-outline"
            variant="secondary"
            fullWidth
            onPress={() => {
              Linking.openURL(sheet.officialSite as string).catch(() => undefined);
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { marginBottom: spacing.sm },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', marginBottom: 4 },
  row: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  desc: { color: colors.muted, fontSize: font.body, lineHeight: 22, marginTop: spacing.sm },
  bullet: { color: colors.muted, fontSize: font.body, lineHeight: 22, marginBottom: 4 },
  hint: { color: colors.faint, fontSize: font.caption, lineHeight: 18, marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.sm },
  cta: { marginTop: spacing.lg },
  noticeInfo: { marginBottom: spacing.md, borderColor: colors.info },
  noticeInfoText: { color: colors.info, fontSize: font.small, lineHeight: 20 },
  noticeWarn: { marginBottom: spacing.md, borderColor: colors.warning },
  noticeWarnText: { color: colors.warning, fontSize: font.small, lineHeight: 20 },
}));
