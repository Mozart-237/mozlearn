import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { Card } from '../ui/Display';
import RichText from './RichText';
import { useApp } from '../../state/AppContext';
import { toGradable, toUserAnswer, type QuestionData } from '../../features/content/questions';
import { gradeQuestion, type QuestionResult } from '../../features/scoring/grading';
import { colors, font, radius, spacing } from '../../theme/tokens';

export type QuestionOutcome = { result: QuestionResult; timeMs: number };

type Props = {
  question: QuestionData;
  position?: string; // ex. « Question 2 / 6 »
  onResult?: (outcome: QuestionOutcome) => void;
  onNext?: () => void;
  nextLabel?: string;
};

// Une question à répondre, avec correction immédiate et explication.
// Le parent doit donner key={question.id} pour repartir de zéro à chaque question.
export default function QuestionCard({ question, position, onResult, onNext, nextLabel }: Props) {
  const { t } = useApp();
  const startedAt = useRef(Date.now());
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [result, setResult] = useState<QuestionResult | null>(null);

  const hasChoices = question.kind === 'single' || question.kind === 'multiple' || question.kind === 'true_false';
  const answer = toUserAnswer(question, { picked, text });
  const checked = result !== null;

  const toggle = (id: string) => {
    if (checked) return;
    if (question.kind === 'multiple') {
      setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
    } else {
      setPicked([id]);
    }
  };

  const check = () => {
    if (checked || answer === null) return;
    const graded = gradeQuestion(toGradable(question), answer, { negativeMarking: 0, partialCredit: true });
    setResult(graded);
    onResult?.({ result: graded, timeMs: Date.now() - startedAt.current });
  };

  const expected =
    question.kind === 'numeric'
      ? question.answerKey?.numeric !== undefined
        ? String(question.answerKey.numeric)
        : ''
      : question.kind === 'short_text'
        ? (question.answerKey?.accepted ?? [])[0] ?? ''
        : '';

  const banner =
    result === null
      ? null
      : result.status === 'correct'
        ? { text: t.study.correct, color: colors.success }
        : result.status === 'partial'
          ? { text: t.study.partial, color: colors.warning }
          : { text: t.study.wrong, color: colors.danger };

  return (
    <Card>
      {position || !question.reviewed ? (
        <View style={styles.meta}>
          {position ? <Text style={styles.position}>{position}</Text> : null}
          {!question.reviewed ? <Text style={styles.tag}>{t.study.unreviewedShort}</Text> : null}
        </View>
      ) : null}

      <RichText source={question.statement} />

      {hasChoices
        ? question.choices.map((c) => {
            const isPicked = picked.includes(c.id);
            const border = checked
              ? c.correct
                ? colors.success
                : isPicked
                  ? colors.danger
                  : colors.border
              : isPicked
                ? colors.primary
                : colors.border;
            const icon = checked
              ? c.correct
                ? 'checkmark-circle'
                : isPicked
                  ? 'close-circle'
                  : 'ellipse-outline'
              : question.kind === 'multiple'
                ? isPicked
                  ? 'checkbox'
                  : 'square-outline'
                : isPicked
                  ? 'radio-button-on'
                  : 'radio-button-off';
            const iconColor = checked ? (c.correct ? colors.success : isPicked ? colors.danger : colors.faint) : isPicked ? colors.primary : colors.muted;
            return (
              <Pressable
                key={c.id}
                onPress={() => toggle(c.id)}
                accessibilityRole={question.kind === 'multiple' ? 'checkbox' : 'radio'}
                accessibilityState={{ selected: isPicked, disabled: checked }}
                style={[styles.choice, { borderColor: border }]}
              >
                <Ionicons name={icon} size={22} color={iconColor} />
                <View style={styles.choiceLabel}>
                  <RichText source={c.label} compact />
                </View>
              </Pressable>
            );
          })
        : (
          <Input
            label={t.study.typeAnswer}
            placeholder={question.kind === 'numeric' ? t.study.numericHint : undefined}
            value={text}
            onChangeText={setText}
            editable={!checked}
            keyboardType={question.kind === 'numeric' ? 'decimal-pad' : 'default'}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}

      {banner ? (
        <View style={[styles.banner, { borderColor: banner.color }]}>
          <Text style={[styles.bannerText, { color: banner.color }]}>{banner.text}</Text>
          {!hasChoices && result?.status !== 'correct' && expected ? (
            <Text style={styles.expected}>
              {t.study.correctAnswer} : {expected}
            </Text>
          ) : null}
        </View>
      ) : null}

      {checked && question.explanation ? (
        <View style={styles.explain}>
          <Text style={styles.explainTitle}>{t.study.explanation}</Text>
          <RichText source={question.explanation} compact />
        </View>
      ) : null}

      {!checked ? (
        <Button label={t.study.check} onPress={check} disabled={answer === null} fullWidth style={styles.cta} />
      ) : onNext ? (
        <Button label={nextLabel ?? t.study.nextQuestion} onPress={onNext} fullWidth style={styles.cta} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  position: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  tag: { color: colors.warning, fontSize: font.caption, fontWeight: '700' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
  },
  choiceLabel: { flex: 1, marginStart: spacing.md },
  banner: { borderWidth: 1, borderRadius: radius.sm, padding: spacing.md, marginTop: spacing.lg },
  bannerText: { fontSize: font.body, fontWeight: '800' },
  expected: { color: colors.text, fontSize: font.small, marginTop: 4 },
  explain: { marginTop: spacing.lg },
  explainTitle: { color: colors.primary, fontSize: font.small, fontWeight: '700', marginBottom: spacing.xs },
  cta: { marginTop: spacing.lg },
});
