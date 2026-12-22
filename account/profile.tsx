import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Chip, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadProfile, saveProfile, type Profile } from '../../features/profile/repository';
import {
  EDUCATION_LEVELS,
  MAX_DIPLOMAS,
  cleanDiplomas,
  type EducationLevel,
} from '../../features/profile/rules';
import { maskPhone } from '../../features/auth/phone';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function ProfileScreen() {
  const { styles, colors } = useStyles();
  const { t, db } = useApp();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [level, setLevel] = useState<EducationLevel | null>(null);
  const [series, setSeries] = useState('');
  const [diplomas, setDiplomas] = useState<string[]>([]);
  const [draftDiploma, setDraftDiploma] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!db) return;
      let off = false;
      loadProfile(db)
        .then((p) => {
          if (off) return;
          setProfile(p);
          if (p) {
            setName(p.displayName);
            setRegion(p.region);
            setCity(p.city);
            setLevel(p.educationLevel);
            setSeries(p.series);
            setDiplomas(p.diplomas);
          }
        })
        .catch(() => !off && setProfile(null));
      return () => {
        off = true;
      };
    }, [db]),
  );

  const addDiploma = () => {
    setDiplomas(cleanDiplomas([...diplomas, draftDiploma]));
    setDraftDiploma('');
  };

  const submit = async () => {
    if (!db || !profile) return;
    if (!name.trim()) {
      setMessage({ ok: false, text: t.identity.nameRequired });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await saveProfile(db, profile.id, {
        displayName: name,
        region,
        city,
        educationLevel: level,
        series,
        diplomas,
      });
      setMessage({ ok: true, text: t.identity.saved });
    } catch {
      setMessage({ ok: false, text: t.identity.saveError });
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <ScreenHeader title={t.identity.profileTitle} onBack={() => router.back()} backLabel={t.common.back} />
  );

  if (profile === undefined) {
    return (
      <Screen>
        {header}
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={64} radiusSize={16} style={{ marginBottom: 10 }} />
        ))}
      </Screen>
    );
  }
  if (profile === null) {
    return (
      <Screen>
        {header}
        <StateView kind="empty" title={t.identity.noProfile} />
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <Input label={t.identity.nameLabel} icon="person-outline" value={name} onChangeText={setName} maxLength={40} />
      <Input label={t.identity.regionLabel} icon="map-outline" value={region} onChangeText={setRegion} maxLength={60} />
      <Input label={t.identity.cityLabel} icon="location-outline" value={city} onChangeText={setCity} maxLength={60} />

      <Text style={styles.label}>{t.identity.educationLabel}</Text>
      <View style={styles.wrap}>
        {EDUCATION_LEVELS.map((code) => (
          <Chip
            key={code}
            label={t.identity.levels[code]}
            selected={level === code}
            onPress={() => setLevel(level === code ? null : code)}
          />
        ))}
      </View>

      <Input
        label={t.identity.seriesLabel}
        placeholder={t.identity.seriesHint}
        icon="school-outline"
        value={series}
        onChangeText={setSeries}
        maxLength={30}
      />

      <Text style={styles.label}>{t.identity.diplomasLabel}</Text>
      <View style={styles.wrap}>
        {diplomas.map((d) => (
          <Chip
            key={d}
            label={`${d}  ✕`}
            selected
            onPress={() => setDiplomas(diplomas.filter((x) => x !== d))}
          />
        ))}
      </View>
      {diplomas.length < MAX_DIPLOMAS ? (
        <View>
          <Input
            placeholder={t.identity.diplomaPlaceholder}
            icon="ribbon-outline"
            value={draftDiploma}
            onChangeText={setDraftDiploma}
            maxLength={60}
            onSubmitEditing={addDiploma}
            returnKeyType="done"
          />
          <Button label={t.identity.addDiploma} variant="secondary" onPress={addDiploma} disabled={!draftDiploma.trim()} />
        </View>
      ) : null}

      {message ? (
        <Text style={[styles.msg, { color: message.ok ? colors.success : colors.danger }]}>{message.text}</Text>
      ) : null}
      <Button label={t.common.save} onPress={submit} loading={busy} fullWidth style={styles.cta} />

      <SectionTitle>{t.identity.phoneTitle}</SectionTitle>
      <ListItem
        title={profile.phone ? maskPhone(profile.phone) : t.identity.phoneNotLinked}
        subtitle={profile.phoneVerified ? t.identity.phoneLinked : t.identity.phoneLinkIntro}
        icon={profile.phoneVerified ? 'checkmark-circle-outline' : 'call-outline'}
        onPress={() => router.push('/account/phone')}
      />
      <ListItem
        title={t.identity.goalsTitle}
        icon="flag-outline"
        onPress={() => router.push('/account/goals')}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  label: { color: colors.muted, fontSize: font.small, fontWeight: '600', marginBottom: spacing.sm, marginTop: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  msg: { fontSize: font.small, marginTop: spacing.md },
  cta: { marginTop: spacing.lg },
}));
