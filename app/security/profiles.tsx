import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Pill, SectionTitle } from '../../components/ui/Display';
import { PressableScale } from '../../components/ui/Motion';
import { Avatar, Intro, LoadingBlock, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { INITIALS_AVATAR } from '../../features/identity/avatars';
import { createQuickProfile, listLocalProfiles, switchProfile, type LocalProfile } from '../../features/identity/securityRepository';
import { useIdentity } from '../../features/identity/ui';
import { MIN_TOUCH, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, marginBottom: spacing.md, minHeight: MIN_TOUCH + 16 },
  rowOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  info: { flex: 1, marginStart: spacing.md },
  name: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.sm },
}));

export default function ProfilesScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const router = useRouter();
  const { db, loaded, reload } = useIdentity();
  const m = t.wp_a1;
  const [list, setList] = useState<LocalProfile[] | null>(null);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => { if (db) setList(await listLocalProfiles(db)); }, [db]);
  useEffect(() => { refresh().catch(() => setFailed(true)); }, [refresh]);

  const header = <ScreenHeader title={m.profilesTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return <Screen>{header}<StateView kind="error" title={m.errUnknown} /></Screen>;
  if (!db || !loaded || !list) return <Screen>{header}<LoadingBlock /></Screen>;

  const open = async (p: LocalProfile) => {
    if (p.current) return;
    if (p.hasPin) { router.push({ pathname: '/security/lock', params: { profile: p.id } }); return; }
    try { await switchProfile(db, p.id); reload(); await refresh(); router.replace('/'); } catch { setError(m.errUnknown); }
  };

  const add = async () => {
    setError(null);
    try {
      await createQuickProfile(db, { displayName: name, avatar: INITIALS_AVATAR, lang, countryId: null });
      setName(''); setAdding(false); await refresh();
    } catch { setError(m.profileNameRequired); }
  };

  return (
    <Screen>
      {header}
      <Intro text={m.profilesIntro} />
      {list.length === 0 ? <StateView kind="empty" title={m.profilesEmpty} /> : null}
      {list.map((p) => (
        <PressableScale key={p.id} onPress={() => open(p)} accessibilityRole="button" accessibilityLabel={`${p.displayName}${p.hasPin ? `, ${m.pinProtected}` : ''}`} style={[styles.row, p.current && styles.rowOn]}>
          <Avatar avatarId={p.avatar} name={p.displayName} size={48} />
          <View style={styles.info}>
            <Text style={styles.name}>{p.displayName}</Text>
            <Text style={styles.sub}>{p.isGuest ? m.profileGuest : m.profileAccount}{p.hasPin ? ` · ${m.pinProtected}` : ''}</Text>
          </View>
          {p.current ? <Pill label={m.activeProfile} tone="success" /> : null}
        </PressableScale>
      ))}
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}

      <SectionTitle>{m.addProfileSection}</SectionTitle>
      {adding ? (
        <Card>
          <Input label={m.profileNameLabel} icon="person-add-outline" value={name} onChangeText={setName} maxLength={40} autoFocus accessibilityLabel={m.profileNameLabel} />
          <Button label={m.addProfile} onPress={add} disabled={!name.trim()} fullWidth />
          <Button label={t.common.cancel} variant="ghost" onPress={() => { setAdding(false); setName(''); }} />
        </Card>
      ) : (
        <Button label={m.addProfile} icon="person-add-outline" variant="secondary" fullWidth onPress={() => setAdding(true)} />
      )}
      <View style={{ height: spacing.lg }} />
      <Note text={m.profilesPinHint} icon="lock-closed-outline" />
      <Button label={m.openPin} variant="ghost" onPress={() => router.push('/security/pin')} />
    </Screen>
  );
}
