import React, { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note, SimBanner } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { activeSessions, isOverLimit, sessionsToClose, type SessionInfo } from '../../features/identity/sessions';
import { listSessions, markOthersRevoked, markSessionRevoked } from '../../features/identity/securityRepository';
import { readToken, refreshSessions, registerThisDevice, sessionLimit } from '../../features/identity/service';
import { errorCodeOf, errorText, fill, formatDateTime, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  error: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 18, marginTop: spacing.sm },
  actions: { marginTop: spacing.md },
}));

export default function SessionsScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const router = useRouter();
  const { db, userId, loaded, transport } = useIdentity();
  const m = t.wp_a1;
  const [list, setList] = useState<SessionInfo[] | null>(null);
  const [limit, setLimit] = useState(3);
  const [sync, setSync] = useState<'ok' | 'revoked' | 'offline'>('offline');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    if (!db || !userId) return;
    try {
      await registerThisDevice(db, userId, transport);
      setSync(await refreshSessions(db, userId, transport));
      setList(await listSessions(db, userId));
      setLimit(await sessionLimit(db));
    } catch { setFailed(true); }
  }, [db, userId, transport]);
  useEffect(() => { refresh(); }, [refresh]);

  const header = <ScreenHeader title={m.sessionsTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return <Screen>{header}<StateView kind="error" title={m.errUnknown} actionLabel={t.common.retry} onAction={() => { setFailed(false); refresh(); }} /></Screen>;
  if (!db || !loaded || !list) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId) return <Screen>{header}<Note tone="warning" text={m.needProfile} /></Screen>;

  const active = activeSessions(list);
  const over = isOverLimit(list, limit);
  const toClose = sessionsToClose(list, limit);
  const current = list.find((s) => s.current);

  const revoke = async (s: SessionInfo) => {
    setBusy(true); setError(null);
    try {
      const token = await readToken();
      if (token && !transport.simulated) await transport.revokeSession(token, s.id);
      await markSessionRevoked(db, userId, s.id);
      setList(await listSessions(db, userId));
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  const revokeOthers = async () => {
    if (!current) return;
    setBusy(true); setError(null);
    try {
      const token = await readToken();
      if (token && !transport.simulated) await transport.revokeOtherSessions(token, current.id);
      await markOthersRevoked(db, userId, current.id);
      setList(await listSessions(db, userId));
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(false); }
  };

  return (
    <Screen>
      {header}
      {transport.simulated ? <SimBanner text={m.sessionsSim} /> : null}
      <Intro text={fill(m.sessionsIntro, { limit })} />
      {sync === 'revoked' ? <Note tone="danger" icon="log-out-outline" text={m.sessionsRevokedHere} /> : null}
      {sync === 'offline' && !transport.simulated ? <Note tone="warning" icon="cloud-offline-outline" text={m.sessionsOffline} /> : null}
      {over ? <Note tone="warning" icon="warning-outline" text={fill(m.sessionsOver, { n: active.length, limit })} /> : null}

      <SectionTitle>{fill(m.sessionsActive, { n: active.length })}</SectionTitle>
      {active.length === 0 ? <StateView kind="empty" title={m.sessionsEmpty} /> : null}
      {active.map((s, i) => (
        <Card key={s.id} style={{ marginBottom: spacing.md }}>
          <ListItem
            index={i} icon={s.platform === 'web' ? 'globe-outline' : 'phone-portrait-outline'} title={s.label}
            subtitle={`${m.lastSeen} ${formatDateTime(s.lastSeenAt, lang)}`}
            right={s.current ? <Pill label={m.thisDevice} tone="success" /> : toClose.some((c) => c.id === s.id) ? <Pill label={m.suggestedClose} tone="warning" /> : undefined}
          />
          {!s.current ? <Button label={m.signOutDevice} icon="log-out-outline" variant="ghost" disabled={busy} onPress={() => revoke(s)} /> : null}
        </Card>
      ))}
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {active.length > 1 ? <Button label={m.signOutOthers} variant="danger" fullWidth loading={busy} onPress={revokeOthers} style={styles.actions} /> : null}
      <Text style={styles.hint}>{transport.simulated ? m.remoteSimHint : m.remoteHint}</Text>
    </Screen>
  );
}
