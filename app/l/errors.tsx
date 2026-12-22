import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, ProgressBar, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { ERROR_CATEGORIES, dominantCategory, type ErrorCategory } from '../../features/scoring/errors';
import { classifyUserErrors, requireUser, setOverride } from '../../features/lotl/repository';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function ErrorsScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp(); const c = t.wp_l; const router = useRouter();
  const { data, failed, reload } = useAsync(async () => classifyUserErrors(db, await requireUser(db), lang), [db, lang]);
  const [editing, setEditing] = useState<string | null>(null);
  const name: Record<ErrorCategory, string> = { careless: c.erCareless, gap: c.erGap, time: c.erTime };
  const help: Record<ErrorCategory, string> = { careless: c.erCarelessHelp, gap: c.erGapHelp, time: c.erTimeHelp };
  const change = async (id: string, cat: ErrorCategory | null) => { await setOverride(db, await requireUser(db), id, cat); setEditing(null); reload(); };
  const total = data ? data.items.length : 0; const focus = data ? dominantCategory(data.summary) : null;
  return (
    <Screen>
      <ScreenHeader title={c.erTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.erIntro}</Text>
      {failed ? <StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={c.back} onAction={reload} /> : null}
      {!data && !failed ? <Skeleton height={120} /> : null}
      {data && total === 0 ? <StateView kind="empty" title={c.erNone} body={c.erNoneBody} /> : null}
      {data && total > 0 ? (
        <View>
          {ERROR_CATEGORIES.map((k) => (
            <Card key={k}>
              <Text style={styles.bold}>{name[k] + ' : ' + data.summary[k] + ' / ' + total + ' ' + c.erTotal}</Text>
              <ProgressBar value={data.summary[k] / total} />
              <Text style={styles.muted}>{help[k]}</Text>
              {focus === k ? <View style={styles.row}><Pill label={c.erFocus} tone="brand" /></View> : null}
            </Card>
          ))}
          {data.unclassified > 0 ? <Text style={styles.muted}>{data.unclassified + ' ' + c.erUnclass}</Text> : null}
          <Text style={styles.muted}>{c.erMethod}</Text>
          <SectionTitle>{c.erTitle}</SectionTitle>
          {data.items.slice(0, 50).map((e) => (
            <Card key={e.answerId} onPress={() => setEditing(editing === e.answerId ? null : e.answerId)} accessibilityLabel={e.topicName}>
              <Text style={styles.bold}>{e.topicName}</Text>
              <View style={styles.row}><Pill label={name[e.category]} tone="warning" />{e.overridden ? <Pill label={c.erOverridden} tone="primary" /> : null}</View>
              {editing === e.answerId ? (
                <View>
                  <Text style={styles.muted}>{c.erChange}</Text>
                  <View style={styles.row}>{ERROR_CATEGORIES.map((k) => <Chip key={k} label={name[k]} selected={k === e.category} onPress={() => change(e.answerId, k)} />)}</View>
                  {e.overridden ? <Button label={c.erReset} variant="secondary" onPress={() => change(e.answerId, null)} /> : null}
                </View>
              ) : null}
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
