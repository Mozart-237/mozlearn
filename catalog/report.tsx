import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Chip, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listReports, submitReport } from '../../features/catalog2/repository';
import { MockReportTransport, REPORT_FIELDS, REPORT_KINDS, validateReport, type ReportField, type ReportKind } from '../../features/catalog2/reports';
import { Body, Page, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function ReportScreen() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const w = t.wp_b1;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [field, setField] = useState<ReportField | null>(null);
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const state = useLoad((d) => listReports(d), []);

  const send = async () => {
    setDone(null);
    const draft = { kind: kind as ReportKind, field, message, link };
    const err = validateReport(draft);
    if (err) { setError((w.reportErrors as Record<string, string>)[err]); return; }
    if (!db) return;
    setError(null); setBusy(true);
    try {
      const r = await submitReport(db, new MockReportTransport(), draft, id ?? null);
      setDone(r.simulated ? w.reportSentSim : w.reportQueued);
      setMessage(''); setLink(''); setKind(null); setField(null);
      state.reload();
    } catch (e) {
      setError((e as Error).message === 'no_user' ? w.reportNoUser : w.error);
    } finally { setBusy(false); }
  };

  return (
    <Page title={w.reportTitle} subtitle={w.reportIntro}>
      <View style={styles.col}>
        <View style={styles.wrap}>{REPORT_KINDS.map((k) => <Chip key={k} label={w.reportKinds[k]} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        <SectionTitle>{w.reportFields.other}</SectionTitle>
        <View style={styles.wrap}>{REPORT_FIELDS.map((f) => <Chip key={f} label={w.reportFields[f]} selected={field === f} onPress={() => setField(field === f ? null : f)} />)}</View>
        <Input label={w.reportMessage} value={message} onChangeText={setMessage} multiline numberOfLines={4} maxLength={800} />
        <Input label={w.reportLink} value={link} onChangeText={setLink} autoCapitalize="none" keyboardType="url" />
        {error && <Text style={styles.err} accessibilityRole="alert">{error}</Text>}
        {done && <Text style={styles.ok} accessibilityLiveRegion="polite">{done}</Text>}
        <Text style={styles.small}>{w.simulation} · {w.neverPay}</Text>
        <Button label={w.reportSend} onPress={send} loading={busy} fullWidth />
        <Body state={state}>
          {(list) => list.length === 0 ? null : (
            <View style={styles.col}>
              <SectionTitle>{w.myReports}</SectionTitle>
              {list.map((r, i) => (
                <ListItem key={r.id} index={i} icon="flag-outline" title={(w.reportKinds as Record<string, string>)[r.kind] ?? r.kind} subtitle={r.message}
                  right={<Pill label={(w.reportStatus as Record<string, string>)[r.status] ?? r.status} tone={r.status === 'sent' || r.status === 'fixed' ? 'success' : 'warning'} />} />
              ))}
            </View>
          )}
        </Body>
      </View>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  err: { color: colors.danger, fontSize: font.small },
  ok: { color: colors.success, fontSize: font.small },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
