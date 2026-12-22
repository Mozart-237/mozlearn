import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import type { AccessEvent, Signal } from '../../features/identity/sessions';
import { loadAccess, recentEvents } from '../../features/identity/securityRepository';
import { sessionLimit } from '../../features/identity/service';
import { fill, formatDateTime, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 18, marginTop: spacing.sm, marginBottom: spacing.md },
}));

export default function SharedAccountScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const router = useRouter();
  const { db, userId, loaded } = useIdentity();
  const m = t.wp_a1;
  const [data, setData] = useState<{ signals: Signal[]; level: 'none' | 'watch' | 'review'; events: AccessEvent[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!db || !userId) return;
    (async () => {
      const limit = await sessionLimit(db);
      const a = await loadAccess(db, userId, Date.now(), limit);
      setData({ ...a, events: await recentEvents(db, userId) });
    })().catch(() => setFailed(true));
  }, [db, userId]);

  const header = <ScreenHeader title={m.sharedTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return <Screen>{header}<StateView kind="error" title={m.errUnknown} /></Screen>;
  if (!db || !loaded || !data) return <Screen>{header}<LoadingBlock /></Screen>;
  if (!userId) return <Screen>{header}<Note tone="warning" text={m.needProfile} /></Screen>;

  const explain = (s: Signal): string => {
    switch (s.id) {
      case 'many_devices': return fill(m.sigManyDevices, { n: s.count, days: s.days ?? 0 });
      case 'simultaneous': return fill(m.sigSimultaneous, { n: s.count, hours: s.hours ?? 0 });
      case 'device_switching': return fill(m.sigSwitching, { n: s.count, hours: s.hours ?? 0 });
      default: return fill(m.sigPinFailures, { n: s.count, hours: s.hours ?? 0 });
    }
  };
  const kindLabel: Record<AccessEvent['kind'], string> = { session_start: m.evSession, pin_failed: m.evPinFailed, pin_ok: m.evPinOk, remote_logout: m.evRemote };

  return (
    <Screen>
      {header}
      <Intro text={m.sharedIntro} />
      {data.level === 'none' ? (
        <Note tone="success" icon="checkmark-circle-outline" text={m.sharedNone} />
      ) : (
        <Note tone={data.level === 'review' ? 'danger' : 'warning'} icon="alert-circle-outline" text={data.level === 'review' ? m.sharedReview : m.sharedWatch} />
      )}

      {data.signals.length > 0 ? <SectionTitle>{m.signalsSection}</SectionTitle> : null}
      {data.signals.map((s, i) => (
        <ListItem key={s.id} index={i} icon="analytics-outline" tone={s.level === 'review' ? 'danger' : 'warning'} title={explain(s)} right={<Pill label={s.level === 'review' ? m.levelReview : m.levelWatch} tone={s.level === 'review' ? 'danger' : 'warning'} />} />
      ))}
      <Text style={styles.hint}>{m.sharedHonest}</Text>

      {data.level !== 'none' ? (
        <>
          <Button label={m.openSessions} icon="phone-portrait-outline" fullWidth onPress={() => router.push('/security/sessions')} />
          <Button label={m.openPin} variant="ghost" onPress={() => router.push('/security/pin')} />
        </>
      ) : null}

      <SectionTitle>{m.eventsSection}</SectionTitle>
      {data.events.length === 0 ? <StateView kind="empty" title={m.eventsEmpty} /> : null}
      {data.events.slice(0, 15).map((e, i) => (
        <ListItem key={`${e.at}-${i}`} index={i} icon="time-outline" title={kindLabel[e.kind]} subtitle={formatDateTime(e.at, lang)} />
      ))}
    </Screen>
  );
}
