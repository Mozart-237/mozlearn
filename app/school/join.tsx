import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { joinClass, leaveClass, listMemberships, requireUser } from '../../features/school/repository';
import { createSchoolTransport } from '../../features/school/transport';
import { deniedText } from '../../features/guardian/labels';
import { useAsync } from '../../features/analytics/useAsync';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  body: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function JoinScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const tr = React.useMemo(() => createSchoolTransport(), []);
  const { data, failed, reload } = useAsync(async () => listMemberships(db!, await requireUser(db!)), [db]);
  const [code, setCode] = useState(''); const [err, setErr] = useState('');
  const header = <ScreenHeader title={c.jTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const join = async () => {
    const r = await joinClass(db!, await requireUser(db!), code);
    if (!r.ok) { setErr(deniedText(t, r.reason)); return; }
    setErr(''); setCode(''); reload();
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.jIntro}</Text>
      {tr.simulated ? <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View> : null}
      <Input label={c.jCode} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={9} />
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      <Button label={c.jBtn} onPress={join} disabled={!code.trim()} />
      <View style={styles.gap}>
        <SectionTitle>{c.scClasses}</SectionTitle>
        {data.length === 0 ? <StateView kind="empty" title={c.jEmpty} /> : data.map((m) => (
          <Card key={m.id}>
            <Text style={styles.body}>{m.code}</Text>
            <Text style={styles.muted}>{m.status === 'joined' ? c.jJoined : c.jPending}</Text>
            <Button label={c.jLeave} variant="ghost" onPress={async () => { await leaveClass(db!, await requireUser(db!), m.id); reload(); }} />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
