import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Chip, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listExams, type ExamItem } from '../../db/repositories';
import { getSetting } from '../../db/settings';
import { addMonthsLocal, isValidExamDate } from '../../features/onboarding/repository';
import { addGoal, listGoals, removeGoal, setPrimaryGoal, type GoalItem } from '../../features/profile/goals';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const MINUTES = [30, 60, 90, 120];

export default function GoalsScreen() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [goals, setGoals] = useState<GoalItem[] | null>(null);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [examId, setExamId] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      const list = await listGoals(db, lang);
      setGoals(list);
      const countryId = await getSetting(db, 'selected_country');
      setExams(countryId ? await listExams(db, countryId, lang) : []);
    } catch {
      setGoals([]);
    }
  }, [db, lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const run = async (action: () => Promise<void>, okText?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (okText) setMessage({ ok: true, text: okText });
      await load();
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      const text =
        code === 'duplicate' ? t.identity.goalDuplicate : code === 'cannot_remove' ? t.identity.cannotRemoveLast : t.identity.goalError;
      setMessage({ ok: false, text });
    } finally {
      setBusy(false);
    }
  };

  const taken = new Set((goals ?? []).map((g) => g.examId));
  const available = exams.filter((e) => !taken.has(e.id));
  const dateOk = isValidExamDate(date);

  return (
    <Screen>
      <ScreenHeader title={t.identity.goalsTitle} onBack={() => router.back()} backLabel={t.common.back} />
      <Text style={styles.intro}>{t.identity.goalsIntro}</Text>

      {goals === null ? (
        [0, 1].map((i) => <Skeleton key={i} height={96} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : goals.length === 0 ? (
        <StateView kind="empty" title={t.main.noPlan} />
      ) : (
        goals.map((g) => (
          <Card key={g.id} style={styles.goal}>
            <Text style={styles.badge}>{g.primary ? t.identity.primaryBadge : t.identity.secondaryBadge}</Text>
            <Text style={styles.goalTitle}>{g.examName}</Text>
            <Text style={styles.goalSub}>
              {g.targetDate} · {g.daysLeft} {t.identity.daysLeftShort} · {g.dailyMinutes} {t.flow.minutesPerDay}
            </Text>
            <View style={styles.actions}>
              {!g.primary ? (
                <Button label={t.identity.setPrimary} variant="secondary" disabled={busy} onPress={() => run(() => setPrimaryGoal(db!, g.id))} />
              ) : null}
              {goals.length > 1 ? (
                <Button label={t.identity.removeGoal} variant="ghost" disabled={busy} onPress={() => run(() => removeGoal(db!, g.id))} />
              ) : null}
            </View>
          </Card>
        ))
      )}

      {message ? <Text style={[styles.msg, { color: message.ok ? colors.success : colors.danger }]}>{message.text}</Text> : null}

      {!adding ? (
        <Button label={t.identity.addGoal} icon="add" onPress={() => setAdding(true)} fullWidth style={styles.cta} />
      ) : (
        <View>
          <SectionTitle>{t.identity.pickExam}</SectionTitle>
          {available.length === 0 ? (
            <StateView kind="empty" title={t.flow.noExamsTitle} />
          ) : (
            available.map((e) => (
              <ListItem
                key={e.id}
                title={e.name}
                subtitle={e.isExample ? t.learn.exampleBadge : undefined}
                icon={examId === e.id ? 'checkmark-circle' : 'ribbon-outline'}
                onPress={() => setExamId(e.id)}
              />
            ))
          )}
          {examId ? (
            <View>
              <Text style={styles.label}>{t.onboarding.examDate}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
                {[1, 2, 3, 6].map((m) => (
                  <Chip key={m} label={`+${m}`} selected={date === addMonthsLocal(m)} onPress={() => setDate(addMonthsLocal(m))} />
                ))}
              </ScrollView>
              <Input
                placeholder="2027-01-31"
                icon="calendar-outline"
                value={date}
                onChangeText={setDate}
                maxLength={10}
                keyboardType="numbers-and-punctuation"
                error={date.length >= 10 && !dateOk ? t.flow.dateInvalid : undefined}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {MINUTES.map((m) => (
                  <Chip key={m} label={`${m} ${t.flow.minutesPerDay}`} selected={minutes === m} onPress={() => setMinutes(m)} />
                ))}
              </ScrollView>
              <Button
                label={t.identity.addGoal}
                fullWidth
                loading={busy}
                disabled={!dateOk}
                style={styles.cta}
                onPress={() =>
                  run(async () => {
                    await addGoal(db!, { lang, examId, examDate: date, dailyMinutes: minutes, primary: false });
                    setAdding(false);
                    setExamId(null);
                    setDate('');
                  }, t.identity.goalAdded)
                }
              />
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  intro: { color: colors.muted, fontSize: font.body, lineHeight: 22, marginBottom: spacing.lg },
  goal: { marginBottom: spacing.md },
  badge: { color: colors.primary, fontSize: font.caption, fontWeight: '700', textTransform: 'uppercase' },
  goalTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '700', marginTop: 2 },
  goalSub: { color: colors.muted, fontSize: font.small, marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  msg: { fontSize: font.small, marginTop: spacing.md },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '600', marginVertical: spacing.sm },
  cta: { marginTop: spacing.lg },
}));
