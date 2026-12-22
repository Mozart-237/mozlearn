import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ProgressBar } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { DIAGNOSTIC_QUESTIONS } from '../../data/seed/diagnostic';
import { pick } from '../../data/types';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type Phase = 'intro' | 'quiz' | 'result';

export default function DiagnosticScreen() {
  const { styles } = useStyles();
  const { t, lang, draft, updateDraft } = useApp();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('intro');
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);

  const total = DIAGNOSTIC_QUESTIONS.length;
  const question = DIAGNOSTIC_QUESTIONS[index];
  const ratio = total > 0 ? correct / total : 0;

  if (!draft.examId) return <Redirect href="/exam" />;

  const goToGoal = (value: number | null) => {
    updateDraft({ diagnosticRatio: value });
    router.push('/goal');
  };

  const confirmAnswer = () => {
    if (selected === null) return;
    const nextCorrect = correct + (selected === question.correctIndex ? 1 : 0);
    setCorrect(nextCorrect);
    setSelected(null);
    if (index + 1 >= total) {
      setPhase('result');
    } else {
      setIndex(index + 1);
    }
  };

  if (phase === 'intro') {
    return (
      <Screen>
        <ScreenHeader
          title={t.onboarding.diagnosticTitle}
          onBack={() => router.back()}
          backLabel={t.common.back}
        />
        <Text style={styles.body}>{t.onboarding.diagnosticBody}</Text>
        <Button
          label={t.flow.diagnosticStart}
          onPress={() => setPhase('quiz')}
          fullWidth
          style={styles.cta}
        />
        <Button
          label={t.flow.skipDiagnostic}
          variant="ghost"
          onPress={() => goToGoal(null)}
          fullWidth
        />
      </Screen>
    );
  }

  if (phase === 'result') {
    const level =
      ratio < 0.4 ? t.flow.levelLow : ratio < 0.75 ? t.flow.levelMid : t.flow.levelHigh;
    return (
      <Screen>
        <ScreenHeader title={t.flow.diagnosticResultTitle} />
        <Card>
          <Text style={styles.score}>
            {correct} / {total}
          </Text>
          <Text style={styles.level}>{level}</Text>
          <ProgressBar value={ratio} style={styles.bar} />
        </Card>
        <Button
          label={t.common.continue}
          onPress={() => goToGoal(ratio)}
          fullWidth
          style={styles.cta}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title={t.onboarding.diagnosticTitle}
        subtitle={`${t.practice.question} ${index + 1} ${t.practice.of} ${total}`}
      />
      <ProgressBar value={index / total} style={styles.bar} />
      <Text style={styles.question}>{pick(question.statement, lang)}</Text>

      {question.choices.map((choice, i) => (
        <Pressable
          key={`${question.id}_${i}`}
          onPress={() => setSelected(i)}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === i }}
          style={[styles.choice, selected === i && styles.choiceSelected]}
        >
          <Text style={[styles.choiceText, selected === i && styles.choiceTextSelected]}>
            {pick(choice, lang)}
          </Text>
        </Pressable>
      ))}

      <Button
        label={index + 1 >= total ? t.practice.finish : t.common.next}
        onPress={confirmAnswer}
        disabled={selected === null}
        fullWidth
        style={styles.cta}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  body: { color: colors.muted, fontSize: font.body, lineHeight: 22 },
  cta: { marginTop: spacing.xl },
  bar: { marginTop: spacing.md, marginBottom: spacing.lg },
  score: { color: colors.text, fontSize: 40, fontWeight: '800', textAlign: 'center' },
  level: {
    color: colors.primary,
    fontSize: font.subtitle,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  question: {
    color: colors.text,
    fontSize: font.title,
    fontWeight: '700',
    lineHeight: 30,
    marginBottom: spacing.xl,
  },
  choice: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.cardAlt },
  choiceText: { color: colors.text, fontSize: font.body },
  choiceTextSelected: { fontWeight: '700' },
}));
