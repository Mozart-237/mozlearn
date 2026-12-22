import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { createClass, flushSchool, listClasses, requireUser } from '../../features/school/repository';
import { createSchoolTransport } from '../../features/school/transport';
import { deniedText } from '../../features/guardian/labels';
import { formatCode } from '../../features/guardian/logic';
import { fill } from '../../features/community/labels';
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

export default function SchoolHome() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const tr = React.useMemo(() => createSchoolTransport(), []);
  const { data, failed, reload } = useAsync(async () => listClasses(db!, await requireUser(db!)), [db]);
  const [name, setName] = useState(''); const [level, setLevel] = useState(''); const [err, setErr] = useState('');
  const header = <ScreenHeader title={c.scTitle} onBack={() => router.back()} backLabel={c.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={c.errTitle} body={c.errBody} actionLabel={t.common.retry} onAction={reload} /></Screen>);
  if (!data) return (<Screen>{header}<Skeleton height={120} radiusSize={16} /></Screen>);
  const add = async () => {
    const r = await createClass(db!, await requireUser(db!), { name, level });
    if (!r.ok) { setErr(deniedText(t, r.reason)); return; }
    setErr(''); setName(''); setLevel(''); await flushSchool(db!, await requireUser(db!), tr); reload();
  };
  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{c.scIntro}</Text>
      {tr.simulated ? <View style={styles.row}><Pill label={c.sim} tone="warning" icon="flask-outline" /></View> : null}
      <Button label={c.scJoin} variant="ghost" onPress={() => router.push('/school/join')} />
      <View style={styles.gap}>
        <SectionTitle>{c.scClasses}</SectionTitle>
        {data.length === 0 ? <StateView kind="empty" title={c.scEmpty} /> : data.map((k) => (
          <Card key={k.id}>
            <Text style={styles.body}>{k.name}{k.level ? ` · ${k.level}` : ''}</Text>
            <Text style={styles.muted}>{fill(c.scCode, { c: formatCode(k.code) })}</Text>
            <Text style={styles.muted}>{k.status === 'active' ? c.scActive : c.scQueued}</Text>
            <Button label={c.scOpen} onPress={() => router.push(`/school/class?id=${k.id}`)} />
          </Card>
        ))}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.scNew}</SectionTitle>
        <Input label={c.scName} value={name} onChangeText={setName} maxLength={80} />
        <Input label={c.scLevel} value={level} onChangeText={setLevel} maxLength={40} />
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Button label={c.scCreate} onPress={add} disabled={name.trim().length < 2} />
      </View>
    </Screen>
  );
}
