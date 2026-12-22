import React, { useCallback, useState } from 'react';
import { Share, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, ListItem, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { CONSENT_KINDS, REQUIRED_CONSENTS, isGranted, type ConsentKind, type ConsentMap } from '../../features/privacy/consents';
import { deleteAllUserData, exportUserData, loadConsents, saveConsent } from '../../features/privacy/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function PrivacyScreen() {
  const { styles, colors } = useStyles();
  const { t, db, resetOnboarding } = useApp();
  const router = useRouter();
  const [consents, setConsents] = useState<ConsentMap>({});
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (db) loadConsents(db).then(setConsents).catch(() => undefined);
    }, [db]),
  );

  const labels: Record<ConsentKind, string> = {
    terms: t.identity.consentTerms,
    privacy: t.identity.consentPrivacy,
    data: t.identity.consentData,
    notifications: t.identity.consentNotifications,
    ai: t.identity.consentAi,
  };

  const toggle = async (kind: ConsentKind, value: boolean) => {
    if (!db) return;
    setConsents(await saveConsent(db, kind, value));
  };

  const doExport = async () => {
    if (!db) return;
    setBusy(true);
    setNote(null);
    try {
      const data = await exportUserData(db);
      if (Object.keys(data.tables).length === 0) {
        setNote({ ok: false, text: t.identity.exportNothing });
      } else {
        await Share.share({ title: 'mozlearn-export.json', message: JSON.stringify(data, null, 2) });
      }
    } catch {
      setNote({ ok: false, text: t.identity.exportError });
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    if (!db) return;
    setBusy(true);
    setNote(null);
    try {
      await deleteAllUserData(db);
      await resetOnboarding();
      router.replace('/welcome');
    } catch {
      setNote({ ok: false, text: t.identity.deleteError });
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t.identity.privacyTitle} onBack={() => router.back()} backLabel={t.common.back} />

      <SectionTitle>{t.identity.consentsTitle}</SectionTitle>
      {CONSENT_KINDS.map((kind) => {
        const required = REQUIRED_CONSENTS.includes(kind);
        const on = isGranted(consents, kind);
        if (required) {
          return (
            <ListItem
              key={kind}
              title={labels[kind]}
              subtitle={`${t.identity.requiredTag}${on ? ` · ${t.identity.consentAccepted}` : ''}`}
              icon={on ? 'checkmark-circle-outline' : 'document-text-outline'}
              onPress={() => router.push({ pathname: '/account/legal', params: { doc: kind } })}
            />
          );
        }
        return (
          <ListItem
            key={kind}
            title={labels[kind]}
            right={<Switch value={on} onValueChange={(v) => toggle(kind, v)} trackColor={{ true: colors.primary, false: colors.border }} />}
          />
        );
      })}

      <SectionTitle>{t.identity.exportTitle}</SectionTitle>
      <Text style={styles.body}>{t.identity.exportBody}</Text>
      <Button label={t.identity.exportAction} icon="download-outline" variant="secondary" onPress={doExport} loading={busy && !confirming} />

      <SectionTitle>{t.identity.deleteTitle}</SectionTitle>
      <Card style={styles.danger}>
        <Text style={styles.body}>{t.identity.deleteBody}</Text>
        {!confirming ? (
          <Button label={t.identity.deleteAction} variant="danger" onPress={() => setConfirming(true)} style={styles.gap} />
        ) : (
          <View style={styles.gap}>
            <Input label={t.identity.deleteConfirm} value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} />
            <Button
              label={t.identity.deleteAction}
              variant="danger"
              loading={busy}
              disabled={typed.trim().toLocaleUpperCase() !== t.identity.deleteWord}
              onPress={doDelete}
            />
            <Button label={t.common.cancel} variant="ghost" onPress={() => { setConfirming(false); setTyped(''); }} />
          </View>
        )}
      </Card>

      {note ? <Text style={[styles.note, { color: note.ok ? colors.success : colors.danger }]}>{note.text}</Text> : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  body: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
  danger: { borderColor: colors.danger },
  gap: { marginTop: spacing.sm },
  note: { fontSize: font.small, marginTop: spacing.md },
}));
