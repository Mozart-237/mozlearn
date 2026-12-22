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
import { DOC_FIELDS, DOC_KINDS, docProgress, renderDoc, type DocFields, type DocKind } from '../../features/lotl/logic';
import { getDraft, requireUser, saveDraft } from '../../features/lotl/repository';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  bold: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function DocumentsScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp(); const c = t.wp_l as Record<string, string>; const router = useRouter();
  const [kind, setKind] = useState<DocKind>('letter');
  const [fields, setFields] = useState<DocFields>({});
  const [saved, setSaved] = useState(false);
  const { data, failed, reload } = useAsync(async () => { const u = await requireUser(db); const f = await getDraft(db, u, kind); setFields(f); setSaved(false); return f; }, [db, kind]);
  const kinds: Record<DocKind, string> = { letter: c.dLetter, cv: c.dCv, request: c.dRequest };
  const label = (k: string) => c['df' + k[0].toUpperCase() + k.slice(1)];
  const labels = Object.fromEntries(DOC_FIELDS[kind].map((k) => [k, label(k)]));
  const progress = docProgress(kind, fields);
  const save = async () => { const u = await requireUser(db); await saveDraft(db, u, kind, fields); setSaved(true); };
  return (
    <Screen>
      <ScreenHeader title={c.dTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.dIntro}</Text>
      <View style={styles.row}>{DOC_KINDS.map((k) => <Chip key={k} label={kinds[k]} selected={k === kind} onPress={() => setKind(k)} />)}</View>
      {failed ? <StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={c.back} onAction={reload} /> : null}
      {!data && !failed ? <Skeleton height={120} /> : null}
      {data ? (
        <View>
          <Text style={styles.muted}>{Math.round(progress * 100)}% {c.dFilled}</Text>
          <ProgressBar value={progress} />
          {DOC_FIELDS[kind].map((k) => (
            <Input key={k} label={label(k)} value={fields[k] ?? ''} onChangeText={(v) => { setSaved(false); setFields({ ...fields, [k]: v }); }} multiline={k.length > 6 && ['motivation', 'strengths', 'body', 'experience', 'education', 'skills'].includes(k)} />
          ))}
          <Button label={c.dSave} onPress={save} />
          {saved ? <Text style={styles.muted} accessibilityLiveRegion="polite">{c.dSaved}</Text> : null}
          <SectionTitle>{c.dPreview}</SectionTitle>
          <Card><Text style={styles.body}>{renderDoc(kind, fields, labels)}</Text></Card>
          <Text style={styles.muted}>{c.dCheckNotice}</Text>
        </View>
      ) : null}
    </Screen>
  );
}
