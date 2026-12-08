import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Chip, Skeleton } from '../../components/ui/Display';
import RichText from '../../components/content/RichText';
import QuestionCard, { type QuestionOutcome } from '../../components/content/QuestionCard';
import { useApp } from '../../state/AppContext';
import { loadAnnalePaper, type AnnalePaperDetail } from '../../features/content/repository';
import type { QuestionData } from '../../features/content/questions';
import { recordPractice } from '../../features/notebook/repository';
import { colors, font, spacing } from '../../theme/tokens';

type Mode = 'read' | 'practice';

// Corrigé en lecture : bonnes réponses repérées + explication
function SolutionBlock({ q, show }: { q: QuestionData; show: boolean }) {
  const { t } = useApp();
  const noChoices = q.choices.length === 0;
  const expected =
    q.kind === 'numeric' ? String(q.answerKey?.numeric ?? '') : (q.answerKey?.accepted ?? []).join(' / ');
  return (
    <View>
      {q.choices.map((c) => {
        const good = show && c.correct;
        return (
          <View key={c.id} style={[styles.choice, good ? styles.choiceGood : null]}>
            <Ionicons
              name={good ? 'checkmark-circle' : 'ellipse-outline'}
              size={20}
              color={good ? colors.success : colors.faint}
            />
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

export default function PaperScreen() {
  const { t, lang, db } = useApp();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [paper, setPaper] = useState<AnnalePaperDetail | null | undefined>(undefined);
  const [mode, setMode] = useState<Mode>('read');
  const [showSolutions, setShowSolutions] = useState(true);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ correct: 0, added: 0 });
  const [round, setRound] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!db || !id) return;
      let off = false;
      loadAnnalePaper(db, id, lang)
        .then((value) => !off && setPaper(value))
        .catch(() => !off && setPaper(null));
      return () => {
        off = true;
      };
    }, [db, id, lang]),
  );

  const header = (
    <ScreenHeader
      title={paper?.title ?? t.study.annales}
      subtitle={paper ? `${paper.examName} · ${paper.year}` : undefined}
      onBack={() => router.back()}
      backLabel={t.common.back}
    />
  );

  if (paper === undefined) {
    return (
      <Screen>
        {header}
        <Skeleton height={160} radiusSize={16} />
      </Screen>
    );
  }
  if (paper === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.study.notFound} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  const total = paper.questions.length;

  const startPractice = () => {
    setMode('practice');
    setIndex(0);
    setScore({ correct: 0, added: 0 });
    setRound(round + 1);
  };

  const onResult = async (q: QuestionData, outcome: QuestionOutcome) => {
    const correct = outcome.result.status === 'correct';
    let added = 0;
    if (db) {
      try {
        added = (await recordPractice(db, q, outcome.result, outcome.timeMs)) ? 1 : 0;
      } catch {
        // l'entraînement continue même si l'enregistrement échoue
      }
    }
    setScore((s) => ({ correct: s.correct + (correct ? 1 : 0), added: s.added + added }));
  };

  const finished = mode === 'practice' && index >= total;
  const current = mode === 'practice' && index < total ? paper.questions[index] : null;

  return (
    <Screen>
      {header}

      {paper.isExample ? (
        <Card style={styles.example}>
          <Text style={styles.exampleText}>{t.catalog.exampleBody}</Text>
        </Card>
      ) : null}

      <View style={styles.modes}>
        <Chip label={t.study.modeRead} selected={mode === 'read'} onPress={() => setMode('read')} />
        <Chip label={t.study.modePractice} selected={mode === 'practice'} onPress={startPractice} />
      </View>

      {total === 0 ? <StateView kind="empty" title={t.study.noAnnales} /> : null}

      {mode === 'read' && total > 0 ? (
        <View>
          <Button
            label={showSolutions ? t.study.hideSolutions : t.study.showSolutions}
            variant="secondary"
            icon={showSolutions ? 'eye-off-outline' : 'eye-outline'}
            onPress={() => setShowSolutions(!showSolutions)}
            style={styles.toggle}
          />
          {paper.questions.map((q, i) => (
            <Card key={q.id} style={styles.question}>
              <Text style={styles.position}>
                {t.study.questionOf} {i + 1} / {total}
              </Text>
              <RichText source={q.statement} />
              <SolutionBlock q={q} show={showSolutions} />
            </Card>
          ))}
        </View>
      ) : null}

      {current ? (
        <QuestionCard
          key={`${round}-${current.id}`}
          question={current}
          position={`${t.study.questionOf} ${index + 1} / ${total}`}
          onResult={(outcome) => {
            onResult(current, outcome);
          }}
          onNext={() => setIndex(index + 1)}
          nextLabel={index + 1 >= total ? t.study.finish : t.study.nextQuestion}
        />
      ) : null}

      {finished ? (
        <Card>
          <Text style={styles.resultTitle}>{t.study.resultTitle}</Text>
          <Text style={styles.resultScore}>
            {score.correct} / {total} {t.study.resultLine}
          </Text>
          {score.added > 0 ? (
            <Text style={styles.resultNote}>
              +{score.added} {t.study.addedLine}
            </Text>
          ) : null}
          <Button label={t.study.restart} onPress={startPractice} fullWidth style={styles.cta} />
          <Button label={t.study.backToRead} variant="secondary" onPress={() => setMode('read')} fullWidth style={styles.cta} />
          {score.added > 0 ? (
            <Button label={t.study.openNotebook} variant="ghost" onPress={() => router.push('/notebook')} />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  example: { borderColor: colors.info, marginBottom: spacing.md },
  exampleText: { color: colors.info, fontSize: font.small, lineHeight: 20 },
  modes: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  toggle: { marginBottom: spacing.md },
  question: { marginBottom: spacing.md },
  position: { color: colors.muted, fontSize: font.caption, fontWeight: '700', marginBottom: spacing.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    marginTop: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  choiceGood: { borderColor: colors.success, backgroundColor: colors.cardAlt },
  choiceLabel: { flex: 1, marginStart: spacing.sm },
  expected: { color: colors.success, fontSize: font.body, fontWeight: '700', marginTop: spacing.md },
  explain: { marginTop: spacing.md },
  explainTitle: { color: colors.primary, fontSize: font.small, fontWeight: '700', marginBottom: spacing.xs },
  resultTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  resultScore: { color: colors.primary, fontSize: font.subtitle, fontWeight: '700', marginTop: spacing.sm },
  resultNote: { color: colors.muted, fontSize: font.small, marginTop: spacing.xs },
  cta: { marginTop: spacing.md },
});
