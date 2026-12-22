import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { acceptRules, getProfile, requireUser, savePseudonym } from '../../features/community/repository';
import { fill, pseudoError } from '../../features/community/labels';
import { RULES_VERSION } from '../../features/community/safety';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  rule: { color: colors.text, fontSize: font.body, lineHeight: 22, marginBottom: spacing.sm },
  err: { color: colors.danger, fontSize: font.small, marginBottom: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function ProfileScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g1;
  const router = useRouter();
  const { data, failed, reload } = useAsync(async () => getProfile(db!, await requireUser(db!)), [db]);
  const [name, setName] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const header = <ScreenHeader title={c.pTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (data === undefined || (data === null && !db)) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const value = name ?? data?.pseudonym ?? '';
  const save = async () => {
    const r = await savePseudonym(db!, await requireUser(db!), value);
    if (!r.ok) { setErr(pseudoError(c, r.reason)); return; }
    setErr(''); setName(null); reload();
  };
  const accept = async () => { await acceptRules(db!, await requireUser(db!)); reload(); };
  const rules = [c.pRule1, c.pRule2, c.pRule3, c.pRule4, c.pRule5, c.pRule6];
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.pIntro}</Text>
      <View style={styles.gap}>
        <Input label={c.pPseudo} value={value} onChangeText={setName} autoCapitalize="none" maxLength={20} accessibilityLabel={c.pPseudo} />
        <Text style={styles.muted}>{c.pHint}</Text>
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Button label={c.pSave} onPress={save} disabled={!value.trim()} />
        {data && name === null ? <Text style={styles.ok}>{c.pSaved}</Text> : null}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.pRulesTitle}</SectionTitle>
        <Card>{rules.map((r, i) => <Text key={i} style={styles.rule}>{`${i + 1}. ${r}`}</Text>)}</Card>
        {data?.rulesAccepted ? <Text style={styles.ok}>{fill(c.pAccepted, { v: RULES_VERSION })}</Text>
          : data ? <Button label={c.pAccept} onPress={accept} /> : <Text style={styles.muted}>{c.pNeedPseudo}</Text>}
      </View>
    </Screen>
  );
}
