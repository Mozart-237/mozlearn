import React, { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Chip, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import {
  addMonthsLocal,
  finishOnboarding,
  isValidExamDate,
} from '../../features/onboarding/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const MINUTES = [30, 60, 90, 120, 180];

export default function GoalScreen() {
  const { styles } = useStyles();
  const { t, lang, db, draft, updateDraft } = useApp();
  const router = useRouter();
  const [name, setName] = useState(draft.displayName);
  const [date, setDate] = useState(draft.examDate);
  const [minutes, setMinutes] = useState(draft.dailyMinutes);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!draft.countryId || !draft.examId) return <Redirect href="/country" />;

  const dateOk = isValidExamDate(date);
  const dateError = date.length >= 10 && !dateOk ? t.flow.dateInvalid : undefined;

  const submit = async () => {
    if (!db || !dateOk || !draft.countryId || !draft.examId) return;
    setBusy(true);
    setFailed(false);
    try {
      await finishOnboarding(db, {
        lang,
        displayName: name.trim(),
        countryId: draft.countryId,
        examId: draft.examId,
        examDate: date,
        dailyMinutes: minutes,
        diagnosticRatio: draft.diagnosticRatio,
      });
      updateDraft({ displayName: name.trim(), examDate: date, dailyMinutes: minutes });
      router.replace('/plan-ready');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const quick: { label: string; months: number }[] = [
    { label: t.flow.inOneMonth, months: 1 },
    { label: t.flow.inTwoMonths, months: 2 },
    { label: t.flow.inThreeMonths, months: 3 },
    { label: t.flow.inSixMonths, months: 6 },
  ];

  return (
    <Screen>
      <ScreenHeader
        title={t.onboarding.goalTitle}
        onBack={() => router.back()}
        backLabel={t.common.back}
      />

      <Input
        label={t.flow.nameLabel}
        placeholder={t.flow.namePlaceholder}
        icon="person-outline"
        value={name}
        onChangeText={setName}
        maxLength={40}
      />

      <Text style={styles.label}>{t.onboarding.examDate}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row}>
        {quick.map((q) => (
          <Chip
            key={q.months}
            label={q.label}
            selected={date === addMonthsLocal(q.months)}
            onPress={() => setDate(addMonthsLocal(q.months))}
          />
        ))}
      </ScrollView>
      <Input
        placeholder="2027-01-31"
        icon="calendar-outline"
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={dateError}
      />
      <Text style={styles.hint}>{t.flow.dateHint}</Text>

      <SectionTitle>{t.onboarding.dailyMinutes}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {MINUTES.map((m) => (
          <Chip
            key={m}
            label={`${m} ${t.flow.minutesPerDay}`}
            selected={minutes === m}
            onPress={() => setMinutes(m)}
          />
        ))}
      </ScrollView>

      {failed ? <Text style={styles.error}>{t.flow.planError}</Text> : null}

      <Button
        label={t.flow.generatePlan}
        onPress={submit}
        loading={busy}
        disabled={!dateOk}
        fullWidth
        style={styles.cta}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  label: {
    color: colors.muted,
    fontSize: font.small,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  row: { marginBottom: spacing.md },
  hint: { color: colors.faint, fontSize: font.caption, marginTop: -spacing.sm },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.lg },
  cta: { marginTop: spacing.xl },
}));
