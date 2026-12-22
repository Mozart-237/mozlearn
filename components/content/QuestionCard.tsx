import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { Card, Pill } from '../ui/Display';
import { PressableScale, Reaction } from '../ui/Motion';
import RichText from './RichText';
import ReportButton from './ReportButton';
import { useApp } from '../../state/AppContext';
import { toGradable, toUserAnswer, type QuestionData } from '../../features/content/questions';
import { gradeQuestion, type QuestionKind, type QuestionResult } from '../../features/scoring/grading';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export type QuestionOutcome = { result: QuestionResult; timeMs: number; answer: string | null };

type Props = {
  question: QuestionData;
  position?: string; // ex. « Question 2 / 6 »
  onResult?: (outcome: QuestionOutcome) => void;
  onNext?: () => void;
  nextLabel?: string;
  // Correction affichée tout de suite (par défaut). Sinon la réponse est enregistrée puis onNext est appelé.
  instant?: boolean;
  onSkip?: () => void; // affiche « Passer »
  reportable?: boolean;
};

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const useStyles = makeStyles((colors) => ({
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: spacing.md, gap: spacing.sm },
  position: { color: colors.muted, fontSize: font.caption, fontWeight: '800', marginEnd: spacing.sm },
  dots: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, marginEnd: 3 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.card,
  },
  letter: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
  },
  letterText: { fontSize: font.small, fontWeight: '900' },
  choiceLabel: { flex: 1, marginStart: spacing.md },
  banner: { borderWidth: 1.5, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.lg, flexDirection: 'row', alignItems: 'center' },
  bannerText: { fontSize: font.body, fontWeight: '900', marginStart: spacing.sm, flex: 1 },
  expected: { color: colors.text, fontSize: font.small, marginTop: 4, marginStart: spacing.sm },
  explain: { marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  explainTitle: { color: colors.primary, fontSize: font.small, fontWeight: '800', marginBottom: spacing.xs },
  cta: { marginTop: spacing.lg },
  skip: { marginTop: spacing.xs },
}));

// Une question à répondre, avec correction immédiate et explication.
// Le parent doit donner key={question.id} pour repartir de zéro à chaque question.
export default function QuestionCard({
  question,
  position,
  onResult,
  onNext,
  nextLabel,
  instant = true,
  onSkip,
  reportable = true,
}: Props) {
  const { styles, colors } = useStyles();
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

  const rawAnswer = (): string | null => {
    if (answer === null) return null;
    return JSON.stringify(hasChoices ? { choices: picked } : { text: text.trim() });
  };

  const check = () => {
    if (checked || answer === null) return;
    const graded = gradeQuestion(toGradable(question), answer, { negativeMarking: 0, partialCredit: true });
    const outcome = { result: graded, timeMs: Date.now() - startedAt.current, answer: rawAnswer() };
    if (instant) setResult(graded);
    onResult?.(outcome);
    if (!instant) onNext?.();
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
        ? { text: t.study.correct, color: colors.success, bg: colors.successSoft, icon: 'checkmark-circle' as const }
        : result.status === 'partial'
          ? { text: t.study.partial, color: colors.warning, bg: colors.warningSoft, icon: 'alert-circle' as const }
          : { text: t.study.wrong, color: colors.danger, bg: colors.dangerSoft, icon: 'close-circle' as const };

  const kindLabel: Record<QuestionKind, string> = {
    single: t.exercises.kindSingle,
    multiple: t.exercises.kindMultiple,
    true_false: t.exercises.kindTrueFalse,
    numeric: t.exercises.kindNumeric,
    short_text: t.exercises.kindShortText,
    essay: '',
  };
  const freqLabel = ['', t.exercises.freqRare, t.exercises.freqCommon, t.exercises.freqVeryCommon][Math.min(3, Math.max(0, question.frequency))];

  return (
    <Card>
      <View style={styles.meta}>
        {position ? <Text style={styles.position}>{position}</Text> : null}
        {kindLabel[question.kind] ? <Pill label={kindLabel[question.kind]} tone="primary" /> : null}
        <View style={styles.dots} accessibilityLabel={`${t.exercises.levelLabel} ${question.difficulty}/5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={[styles.dot, { backgroundColor: n <= question.difficulty ? colors.brand : colors.border }]} />
          ))}
        </View>
        {freqLabel ? <Pill label={freqLabel} tone="success" /> : null}
        {!question.reviewed ? <Pill label={t.study.unreviewedShort} tone="warning" /> : null}
      </View>

      <RichText source={question.statement} />

      {hasChoices ? (
        question.choices.map((c, index) => {
          const isPicked = picked.includes(c.id);
          const good = checked && c.correct;
          const bad = checked && isPicked && !c.correct;
          const border = good ? colors.success : bad ? colors.danger : isPicked ? colors.primary : colors.border;
          const bg = good ? colors.successSoft : bad ? colors.dangerSoft : isPicked ? colors.primarySoft : colors.card;
          const letterBg = good ? colors.success : bad ? colors.danger : isPicked ? colors.primary : colors.cardAlt;
          const letterFg = good || bad || isPicked ? '#FFFFFF' : colors.muted;
          return (
            <PressableScale
              key={c.id}
              onPress={() => toggle(c.id)}
              scaleTo={0.98}
              accessibilityRole={question.kind === 'multiple' ? 'checkbox' : 'radio'}
              accessibilityState={{ selected: isPicked, disabled: checked }}
              style={[styles.choice, { borderColor: border, backgroundColor: bg }]}
            >
              <View style={[styles.letter, { backgroundColor: letterBg }]}>
                {good ? (
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                ) : bad ? (
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                ) : (
                  <Text style={[styles.letterText, { color: letterFg }]}>{LETTERS[index] ?? index + 1}</Text>
                )}
              </View>
              <View style={styles.choiceLabel}>
                <RichText source={c.label} compact />
              </View>
            </PressableScale>
          );
        })
      ) : (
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
        <Reaction kind={result?.status === 'correct' ? 'pop' : 'shake'}>
          <View style={[styles.banner, { borderColor: banner.color, backgroundColor: banner.bg }]}>
            <Ionicons name={banner.icon} size={26} color={banner.color} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.bannerText, { color: banner.color }]}>{banner.text}</Text>
              {!hasChoices && result?.status !== 'correct' && expected ? (
                <Text style={styles.expected}>
                  {t.study.correctAnswer} : {expected}
                </Text>
              ) : null}
            </View>
          </View>
        </Reaction>
      ) : null}

      {checked && question.explanation ? (
        <View style={styles.explain}>
          <Text style={styles.explainTitle}>{t.study.explanation}</Text>
          <RichText source={question.explanation} compact />
        </View>
      ) : null}

      {!checked ? (
        <>
          <Button
            label={instant ? t.study.check : t.exercises.validate}
            onPress={check}
            disabled={answer === null}
            fullWidth
            style={styles.cta}
          />
          {onSkip ? <Button label={t.exercises.skip} variant="ghost" onPress={onSkip} style={styles.skip} /> : null}
        </>
      ) : onNext ? (
        <Button label={nextLabel ?? t.study.nextQuestion} icon="arrow-forward" onPress={onNext} fullWidth style={styles.cta} />
      ) : null}

      {reportable && instant ? <ReportButton questionId={question.id} /> : null}
    </Card>
  );
}
