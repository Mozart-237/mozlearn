import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import RichText from './RichText';
import { useApp } from '../../state/AppContext';
import type { QuestionData } from '../../features/content/questions';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    marginTop: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  choiceGood: { borderColor: colors.success, backgroundColor: colors.successSoft },
  choiceLabel: { flex: 1, marginStart: spacing.sm },
  expected: { color: colors.success, fontSize: font.body, fontWeight: '800', marginTop: spacing.md },
  explain: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  explainTitle: { color: colors.primary, fontSize: font.small, fontWeight: '800', marginBottom: spacing.xs },
}));

// Corrigé d'une question : bonnes réponses repérées + explication
export default function SolutionBlock({ q, show = true }: { q: QuestionData; show?: boolean }) {
  const { styles, colors } = useStyles();
  const { t } = useApp();
  const noChoices = q.choices.length === 0;
  const expected = q.kind === 'numeric' ? String(q.answerKey?.numeric ?? '') : (q.answerKey?.accepted ?? []).join(' / ');
  return (
    <View>
      {q.choices.map((c) => {
        const good = show && c.correct;
        return (
          <View key={c.id} style={[styles.choice, good ? styles.choiceGood : null]}>
            <Ionicons name={good ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={good ? colors.success : colors.faint} />
            <View style={styles.choiceLabel}>
              <RichText source={c.label} compact />
            </View>
          </View>
        );
      })}
      {show && noChoices && expected ? (
        <Text style={styles.expected}>
          {t.study.correctAnswer} : {expected}
        </Text>
      ) : null}
      {show && q.explanation ? (
        <View style={styles.explain}>
          <Text style={styles.explainTitle}>{t.study.explanation}</Text>
          <RichText source={q.explanation} compact />
        </View>
      ) : null}
    </View>
  );
}
