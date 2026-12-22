import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { DECISION_CATEGORIES, addDecision, listDecisions, type DecisionCategory } from '../../features/impact/repository';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function DecisionsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_f;
  const router = useRouter();
  const [title, setTitle] = useState(''); const [why, setWhy] = useState(''); const [cat, setCat] = useState<DecisionCategory>('data'); const [err, setErr] = useState('');
  const { data, failed, reload } = useAsync(() => listDecisions(db!), [db]);
  const names: Record<DecisionCategory, string> = { data: c.catData, algorithm: c.catAlgorithm, content: c.catContent, privacy: c.catPrivacy, other: c.catOther };
  const header = <ScreenHeader title={c.decTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const save = async () => { if (await addDecision(db!, { category: cat, title, rationale: why })) { setTitle(''); setWhy(''); setErr(''); reload(); } else setErr(c.decInvalid); };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.decIntro}</Text>
      <Text style={styles.muted}>{c.decAppend}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.decNew}</SectionTitle>
        <Input label={c.decName} value={title} onChangeText={setTitle} />
        <Input label={c.decWhy} value={why} onChangeText={setWhy} multiline />
        <Text style={styles.muted}>{c.decCat}</Text>
        <View style={styles.row}>{DECISION_CATEGORIES.map((k) => <Chip key={k} label={names[k]} selected={cat === k} onPress={() => setCat(k)} />)}</View>
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Button label={c.add} onPress={save} />
      </View>
      <View style={styles.gap}>
        {data.length === 0 ? <StateView kind="empty" title={t.states.emptyTitle} body={c.decEmpty} /> : data.map((d) => (
          <Card key={d.id} style={{ marginBottom: spacing.sm }}>
            <Pill label={names[d.category]} />
            <Text style={styles.title}>{d.title}</Text>
            {d.rationale ? <Text style={styles.muted}>{d.rationale}</Text> : null}
            <Text style={styles.muted}>{new Date(d.createdAt).toLocaleString()}</Text>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
