import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { useAsync } from '../../features/analytics/useAsync';
import { addTrustedContact, listHelp, removeHelp, saveScreening } from '../../features/wellbeing/repository';
import { requireUser } from '../../features/notify/repository';
import { SCREEN_QUESTIONS, type ScreenKey, type ScreenLevel } from '../../features/wellbeing/logic';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm, alignItems: 'center' },
  gap: { marginTop: spacing.lg },
}));

export default function CareScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_j; const router = useRouter();
  const [ans, setAns] = useState<Partial<Record<ScreenKey, boolean>>>({});
  const [res, setRes] = useState<{ level: ScreenLevel; danger: boolean } | null>(null);
  const [label, setLabel] = useState(''); const [contact, setContact] = useState('');
  const { data, failed, reload } = useAsync(async () => {
    const u = await requireUser(db!);
    const row = await db!.getFirstAsync<{ country_id: string | null }>('SELECT country_id FROM users WHERE id = ?', [u]);
    return { u, help: await listHelp(db!, u, row?.country_id ?? null) };
  }, [db]);
  const header = <ScreenHeader title={c.sTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={140} radiusSize={16} /></Screen>);
  const check = async () => { const r = await saveScreening(db!, data.u, ans); setRes({ level: r.level, danger: ans.selfHarm === true }); };
  const levelText = res ? (res.level === 'support' ? c.sSupport : res.level === 'watch' ? c.sWatch : c.sNone) : '';
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.sIntro}</Text>
      {SCREEN_QUESTIONS.map((k) => (
        <Card key={k}>
          <Text style={styles.body}>{c[`sq_${k}` as const]}</Text>
          <View style={styles.row}>
            <Chip label={c.yes} selected={ans[k] === true} onPress={() => setAns({ ...ans, [k]: true })} />
            <Chip label={c.no} selected={ans[k] === false} onPress={() => setAns({ ...ans, [k]: false })} />
          </View>
        </Card>
      ))}
      <View style={styles.gap}><Button label={c.sCheck} onPress={check} /></View>
      {res ? (
        <View style={styles.gap} accessibilityLiveRegion="polite">
          <Card><Text style={styles.body}>{levelText}</Text>{res.level !== 'none' ? <Text style={styles.body}>{c.sMinor}</Text> : null}</Card>
          {res.danger ? <Card><Text style={styles.body}>{c.sDanger}</Text></Card> : null}
        </View>
      ) : null}
      <SectionTitle>{c.hResources}</SectionTitle>
      {data.help.length === 0 ? <StateView kind="empty" title={c.hNone} body={c.hEmptyBody} /> : null}
      {data.help.map((h) => (
        <Card key={h.id}>
          <Text style={styles.body}>{h.label}</Text>
          <Text style={styles.muted}>{h.contact ?? c.hNotComm}</Text>
          <View style={styles.row}>
            {h.source === 'config' ? <Pill label={h.verified ? c.hVerified : c.hNotVerified} tone={h.verified ? 'success' : 'warning'} /> : null}
            {h.source === 'user' ? <Button label={c.hRemove} variant="ghost" onPress={async () => { await removeHelp(db!, data.u, h.id); reload(); }} /> : null}
          </View>
        </Card>
      ))}
      <SectionTitle>{c.hTrusted}</SectionTitle>
      <Card>
        <Input label={c.hLabel} value={label} onChangeText={setLabel} />
        <Input label={c.hContact} value={contact} onChangeText={setContact} />
        <Button label={c.hAdd} variant="secondary" onPress={async () => { if (await addTrustedContact(db!, data.u, label, contact)) { setLabel(''); setContact(''); reload(); } }} />
        <Text style={styles.muted}>{c.hPrivate}</Text>
      </Card>
    </Screen>
  );
}
