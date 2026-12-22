import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { acceptCharter, charterStatus, consumeSingleUse, currentUserId, isSingleUseConsumed, lastReminderShown, listIntegrityEvents, markReminderShown } from '../../features/catalog2/repository';
import { CHARTER_VERSION, integrityReminderDue, watermarkId, watermarkTiles } from '../../features/catalog2/integrity';
import { Body, Page, fmtDate, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const DEMO_ID = 'demo_sensitive';

export default function IntegrityScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const w = t.wp_b1;
  const [opened, setOpened] = useState(false);
  const state = useLoad(async (d) => ({
    charter: await charterStatus(d),
    user: await currentUserId(d),
    last: await lastReminderShown(d),
    consumed: await isSingleUseConsumed(d, 'demo', DEMO_ID),
    events: await listIntegrityEvents(d),
  }), []);

  return (
    <Page title={w.integrityTitle}>
      <Body state={state}>
        {(d) => {
          const accepted = d.charter.version === CHARTER_VERSION && d.charter.acceptedAt !== null;
          const due = integrityReminderDue({ sensitive: true, charterVersion: d.charter.version, lastShownAt: d.last, now: Date.now() });
          const tiles = d.user ? watermarkTiles(d.user, DEMO_ID, new Date().toISOString().slice(0, 10)) : [];
          return (
            <View style={styles.col}>
              <SectionTitle>{w.charterTitle}</SectionTitle>
              <Text style={styles.small}>{w.charterDraft}</Text>
              <Card>{w.charterItems.map((x, i) => <Text key={i} style={styles.body}>{i + 1}. {x}</Text>)}</Card>
              <Text style={styles.strong}>{w.sanctionsTitle}</Text>
              <Text style={styles.small}>{w.sanctionsBody}</Text>
              {accepted ? <Pill label={w.charterAccepted} tone="success" /> : (
                <Button label={w.charterAccept} onPress={async () => { if (db) { await acceptCharter(db); state.reload(); } }} />
              )}
              {due && (
                <Card accessibilityLabel={w.reminderTitle}>
                  <Text style={styles.strong}>{w.reminderTitle}</Text>
                  <Text style={styles.body}>{w.reminderBody}</Text>
                  <Button label={w.continueBtn} variant="secondary" onPress={async () => { if (db) { await markReminderShown(db); state.reload(); } }} />
                </Card>
              )}
              <SectionTitle>{w.watermarkTitle}</SectionTitle>
              <Text style={styles.small}>{w.watermarkBody}</Text>
              {d.user && <Text style={styles.small}>{w.idLabel} : {watermarkId(d.user)}</Text>}
              <View style={styles.demo} accessibilityLabel={w.watermarkTitle}>
                <Text style={styles.body}>[Exemple] {w.watermarkTitle}</Text>
                {tiles.map((x, i) => (
                  <Text key={i} pointerEvents="none" style={[styles.mark, { top: `${x.top}%`, start: `${x.start}%`, transform: [{ rotate: `${x.rotate}deg` }] }]}>{x.text}</Text>
                ))}
              </View>
              <SectionTitle>{w.singleUseTitle}</SectionTitle>
              <Text style={styles.small}>{w.singleUseBody}</Text>
              {d.consumed && !opened ? <Text style={styles.small}>{w.singleUseConsumed}</Text> : (
                <Button label={opened ? w.charterAccepted : w.singleUseOpen} variant="secondary" disabled={opened}
                  onPress={async () => { if (db && (await consumeSingleUse(db, 'demo', DEMO_ID))) setOpened(true); else state.reload(); }} />
              )}
              <SectionTitle>{w.anomaliesTitle}</SectionTitle>
              <Text style={styles.small}>{w.anomaliesBody}</Text>
              {d.events.length === 0 ? <Text style={styles.small}>{w.noAnomalies}</Text> : d.events.map((e, i) => (
                <ListItem key={e.id} index={i} icon="information-circle-outline" tone="warning" title={(w.anomalyKinds as Record<string, string>)[e.kind] ?? e.kind} subtitle={fmtDate(new Date(e.createdAt).toISOString().slice(0, 10), lang)} />
              ))}
              <Text style={styles.warn}>{w.neverPay}</Text>
            </View>
          );
        }}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  warn: { color: colors.warning, fontSize: font.small, fontWeight: '600' },
  demo: { height: 120, borderRadius: 12, backgroundColor: colors.cardAlt, padding: spacing.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  mark: { position: 'absolute', color: colors.faint, opacity: 0.45, fontSize: font.caption },
}));
