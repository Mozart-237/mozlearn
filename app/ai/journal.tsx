import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { cacheClear, countReports, listAudit, type AuditRow } from '../../features/ai/repository';
import { loadAiConfig, saveAiConfig } from '../../features/ai/config';
import { eventText, fill } from '../../features/ai/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  gap: { marginTop: spacing.lg },
}));

export default function AiJournal() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const c = t.wp_e;
  const router = useRouter();
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [reports, setReports] = useState(0);
  const [free, setFree] = useState('');
  const [prem, setPrem] = useState('');
  const [ttl, setTtl] = useState('7');
  const [msg, setMsg] = useState('');
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listAudit(db, 60), countReports(db), loadAiConfig(db)]).then(([a, n, cfg]) => {
      setRows(a); setReports(n);
      setFree(cfg.freeChatPerDay === null ? '' : String(cfg.freeChatPerDay)); setPrem(cfg.premiumChatPerDay === null ? '' : String(cfg.premiumChatPerDay)); setTtl(String(cfg.cacheTtlDays));
    }).catch(() => setFailed(true));
  }, [db]);
  useEffect(load, [load]);

  const toLimit = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\D/g, '')));
  const save = async () => { if (!db) return; await saveAiConfig(db, { freeChatPerDay: toLimit(free), premiumChatPerDay: toLimit(prem), cacheTtlDays: Number(ttl.replace(/\D/g, '')) || 7 }); setMsg(c.saved); };
  const clear = async () => { if (!db) return; await cacheClear(db); setMsg(c.cacheCleared); };

  const header = <ScreenHeader title={c.jTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!rows) return (<Screen>{header}<Skeleton height={120} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={80} radiusSize={16} /></Screen>);

  return (
    <Screen>
      {header}
      <Text style={styles.muted}>{fill(c.jReports, { n: reports })}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.setTitle}</SectionTitle>
        <Text style={styles.muted}>{c.setNote}</Text>
        <Input label={c.setFree} value={free} onChangeText={setFree} keyboardType="number-pad" />
        <Input label={c.setPremium} value={prem} onChangeText={setPrem} keyboardType="number-pad" />
        <Input label={c.setCacheTtl} value={ttl} onChangeText={setTtl} keyboardType="number-pad" />
        <Button label={c.save} onPress={save} />
        <Button label={c.clearCache} variant="secondary" onPress={clear} style={{ marginTop: spacing.sm }} />
        {msg ? <Text style={styles.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.jTitle}</SectionTitle>
        {rows.length === 0 ? <StateView kind="empty" title={t.states.emptyTitle} body={c.jEmpty} /> : rows.map((r) => (
          <Card key={r.id} style={{ marginBottom: spacing.sm }}>
            <Text style={styles.title}>{eventText(c, r.event)}</Text>
            <Text style={styles.muted}>{new Date(r.createdAt).toLocaleString()}</Text>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
