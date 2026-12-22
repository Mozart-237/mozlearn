import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { createMockSession, listMockExams, type MockExamItem } from '../../features/mock/repository';
import { DEFAULT_QUESTION_CAP, type MockSize } from '../../features/mock/rules';
import type { LockMode } from '../../features/mock/timer';
import { durationLabel } from '../../features/mock/ui/format';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  title: { color: colors.text, fontSize: font.subtitle, fontWeight: '900' },
  paper: { marginBottom: spacing.sm },
  paperHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paperName: { color: colors.text, fontSize: font.body, fontWeight: '800', flex: 1, marginEnd: spacing.sm },
  meta: { color: colors.muted, fontSize: font.small, marginTop: 4, lineHeight: 20 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
  honest: { color: colors.muted, fontSize: font.caption, lineHeight: 18, marginTop: spacing.lg },
  cta: { marginTop: spacing.xl },
  err: { color: colors.danger, fontSize: font.small, marginTop: spacing.md },
}));

export default function MockSetup() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d1;
  const router = useRouter();
  const { exam } = useLocalSearchParams<{ exam?: string }>();
  const [item, setItem] = useState<MockExamItem | null | undefined>(undefined);
  const [size, setSize] = useState<MockSize>('full');
  const [mode, setMode] = useState<LockMode>('strict');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!db) return;
    listMockExams(db, lang).then((all) => setItem(all.find((e) => e.examId === exam) ?? null)).catch(() => setItem(null));
  }, [db, lang, exam]);

  const header = <ScreenHeader title={c.setupTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (item === undefined) {
    return (
      <Screen>
        {header}
        <Skeleton height={90} radiusSize={16} style={{ marginBottom: 10 }} />
        <Skeleton height={90} radiusSize={16} />
      </Screen>
    );
  }
  if (item === null) {
    return (
      <Screen>
        {header}
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.back} onAction={() => router.back()} />
      </Screen>
    );
  }

  const start = async () => {
    if (!db || busy) return;
    setBusy(true);
    setError('');
    try {
      const id = await createMockSession(db, { examId: item.examId, size, mode });
      router.replace({ pathname: '/mock/run', params: { session: id } });
    } catch (e) {
      setError((e as Error).message === 'no_user' ? c.errNoUser : c.errCreate);
      setBusy(false);
    }
  };
  const confirmStart = () => {
    if (mode === 'strict') {
      Alert.alert(c.strictConfirmTitle, c.strictConfirmBody, [
        { text: t.common.cancel, style: 'cancel' },
        { text: c.begin, onPress: start },
      ]);
    } else start().catch(() => undefined);
  };

  return (
    <Screen>
      {header}
      <FadeIn>
        <Text style={styles.title}>{item.name}</Text>
      </FadeIn>
      <SectionTitle>{c.papersTitle}</SectionTitle>
      {item.papers.map((p) => {
        const s = p.spec;
        const wanted = s.questionCount ?? DEFAULT_QUESTION_CAP;
        return (
          <Card key={s.paperId} style={styles.paper}>
            <View style={styles.paperHead}>
              <Text style={styles.paperName}>{p.name}</Text>
              {p.available === 0 ? <Pill label={c.noQuestionsPill} tone="warning" /> : <Pill label={`${Math.min(p.available, wanted)} ${c.questionsShort}`} tone="success" />}
            </View>
            <Text style={styles.meta}>
              {durationLabel(s.durationMin)} · {c.coefficient} {s.coefficient} · {c.outOf} {s.maxScore}
              {s.negativeMarking > 0 ? ` · ${c.negative} −${s.negativeMarking}` : ''}
            </Text>
            <View style={styles.pills}>
              {s.part ? <Pill label={`${c.eliminatoryPart} < ${s.part.threshold}/${s.part.scale}`} tone="danger" icon="alert-circle" /> : null}
              {s.filter && s.eliminatoryBelow !== null ? <Pill label={`${c.filterRule} < ${s.eliminatoryBelow}`} tone="danger" icon="funnel" /> : null}
              {s.thresholdUnknown ? <Pill label={c.thresholdUnknown} tone="warning" icon="help-circle" /> : null}
              {s.format !== 'qcm' && p.available > 0 ? <Pill label={c.bankBased} tone="primary" /> : null}
            </View>
          </Card>
        );
      })}

      <SectionTitle>{c.modeTitle}</SectionTitle>
      <Text style={styles.hint}>{mode === 'strict' ? c.modeStrictHint : c.modeTrainingHint}</Text>
      <View style={styles.chips}>
        <Chip label={c.modeStrict} icon="lock-closed" selected={mode === 'strict'} onPress={() => setMode('strict')} />
        <Chip label={c.modeTraining} icon="school" selected={mode === 'training'} onPress={() => setMode('training')} />
      </View>

      <SectionTitle>{c.sizeTitle}</SectionTitle>
      <Text style={styles.hint}>{size === 'full' ? c.sizeFullHint : c.sizeShortHint}</Text>
      <View style={styles.chips}>
        <Chip label={c.sizeFull} selected={size === 'full'} onPress={() => setSize('full')} />
        <Chip label={c.sizeShort} selected={size === 'short'} onPress={() => setSize('short')} />
      </View>

      <Text style={styles.honest}>{c.honestNote}</Text>
      {error ? <Text style={styles.err}>{error}</Text> : null}
      <Button label={c.begin} icon="play" variant="brand" fullWidth loading={busy} onPress={confirmStart} style={styles.cta} />
    </Screen>
  );
}
