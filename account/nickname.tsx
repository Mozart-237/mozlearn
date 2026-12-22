import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, SectionTitle } from '../../components/ui/Display';
import { Avatar, Intro, LoadingBlock, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { checkNickname, NICKNAME_MAX } from '../../features/identity/account';
import { AVATARS, INITIALS_AVATAR } from '../../features/identity/avatars';
import { loadExtra, saveAvatar, saveNickname } from '../../features/identity/repository';
import { useIdentity } from '../../features/identity/ui';
import { MIN_TOUCH, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  preview: { alignItems: 'center', marginBottom: spacing.lg },
  name: { color: colors.text, fontSize: font.subtitle, fontWeight: '800', marginTop: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, padding: 4, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  cellOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  ok: { color: colors.success, fontSize: font.small, marginTop: spacing.sm },
}));

export default function NicknameScreen() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { db, userId, loaded } = useIdentity();
  const [ready, setReady] = useState(false);
  const [nick, setNick] = useState('');
  const [avatar, setAvatar] = useState(INITIALS_AVATAR);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!db || !userId) return;
    Promise.all([loadExtra(db, userId), db.getFirstAsync<{ display_name: string }>('SELECT display_name FROM users WHERE id = ?', [userId])])
      .then(([x, u]) => { setNick(x.nickname); setAvatar(x.avatar); setName(u?.display_name ?? ''); setReady(true); })
      .catch(() => setReady(true));
  }, [db, userId]);

  const header = <ScreenHeader title={t.wp_a1.nicknameTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || !ready) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId) return <Screen>{header}<Note tone="warning" text={t.wp_a1.needProfile} /></Screen>;

  const save = async () => {
    setError(null); setSaved(false);
    try {
      if (nick.trim()) {
        const c = checkNickname(nick);
        if (!c.ok) { setError(c.reason === 'length' ? t.wp_a1.nickLength : c.reason === 'chars' ? t.wp_a1.nickChars : t.wp_a1.nickPersonal); return; }
        await saveNickname(db, userId, c.value); setNick(c.value);
      } else await saveNickname(db, userId, null);
      await saveAvatar(db, userId, avatar);
      setSaved(true);
    } catch { setError(t.wp_a1.errUnknown); }
  };

  const shown = nick.trim() || name;
  return (
    <Screen>
      {header}
      <Intro text={t.wp_a1.nicknameIntro} />
      <View style={styles.preview}>
        <Avatar avatarId={avatar} name={shown} size={88} />
        <Text style={styles.name}>{shown}</Text>
      </View>
      <Card>
        <Input label={t.wp_a1.nicknameLabel} icon="at-outline" value={nick} onChangeText={(v) => { setNick(v); setSaved(false); }} maxLength={NICKNAME_MAX} autoCorrect={false} accessibilityLabel={t.wp_a1.nicknameLabel} error={error ?? undefined} />
      </Card>
      <SectionTitle>{t.wp_a1.avatarSection}</SectionTitle>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {[INITIALS_AVATAR, ...AVATARS.map((a) => a.id)].map((id) => (
          <Pressable key={id} onPress={() => { setAvatar(id); setSaved(false); }} accessibilityRole="radio" accessibilityState={{ selected: avatar === id }} accessibilityLabel={id === INITIALS_AVATAR ? t.wp_a1.avatarInitials : `${t.wp_a1.avatarItem} ${id}`} style={[styles.cell, avatar === id && styles.cellOn]}>
            <Avatar avatarId={id} name={shown} size={52} />
          </Pressable>
        ))}
      </View>
      <Note text={t.wp_a1.nicknamePrivacy} icon="shield-checkmark-outline" />
      <Button label={t.common.save} onPress={save} fullWidth />
      {saved ? <Text style={styles.ok} accessibilityLiveRegion="polite">{t.wp_a1.saved}</Text> : null}
    </Screen>
  );
}
