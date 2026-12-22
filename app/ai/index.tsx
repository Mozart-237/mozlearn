import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, Pill, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { useApp } from '../../state/AppContext';
import { clearConversation, latestConversation, listMessages, reportMessage, REPORT_REASONS, type StoredMessage } from '../../features/ai/repository';
import { askAssistant, remainingChats } from '../../features/ai/service';
import { HttpAiTransport, ASSIST_LEVELS, ASSIST_MODES, type AssistLevel, type AssistMode } from '../../features/ai/transport';
import { LocalAiTransport } from '../../features/ai/local';
import { fill, noticeText, reasonText, refusalTexts } from '../../features/ai/labels';
import { font, MIN_TOUCH, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  user: { alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  userText: { color: colors.onPrimary, fontSize: font.body, lineHeight: 22 },
  bot: { alignSelf: 'flex-start', maxWidth: '94%', marginBottom: spacing.md },
  botText: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  banner: { fontSize: 12, fontWeight: '800', color: colors.warning, marginBottom: spacing.xs },
  src: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  srcTitle: { color: colors.primary, fontWeight: '800', fontSize: font.small, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingTop: spacing.sm },
  input: { flex: 1, minHeight: MIN_TOUCH + 4, maxHeight: 120, backgroundColor: colors.card, color: colors.text, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, fontSize: font.body },
}));

export default function AiChat() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_e;
  const router = useRouter();
  const scroll = useRef<ScrollView>(null);
  const [convId, setConvId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<StoredMessage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<AssistMode>('qa');
  const [level, setLevel] = useState<AssistLevel>('standard');
  const [busy, setBusy] = useState(false);
  const [quota, setQuota] = useState<string>('');
  const [reporting, setReporting] = useState<string | null>(null);

  const refreshQuota = useCallback(async () => {
    if (!db) return;
    const q = await remainingChats(db).catch(() => null);
    if (!q) return;
    const plan = q.plan === 'premium' ? c.planPremium : c.planFree;
    setQuota(`${plan} · ${q.left === null ? c.quotaUnlimited : fill(c.quotaLeft, { n: q.left })}`);
  }, [db, c]);
  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    latestConversation(db).then(async (id) => { setConvId(id); setMsgs(id ? await listMessages(db, id) : []); }).catch(() => setFailed(true));
    refreshQuota();
  }, [db, refreshQuota]);
  useEffect(load, [load]);
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50); }, [msgs]);

  const send = async () => {
    if (!db || busy || !text.trim()) return;
    setBusy(true);
    try {
      const r = await askAssistant(db, new HttpAiTransport(), new LocalAiTransport(db), { query: text, lang, mode, level, conversationId: convId, refusalText: refusalTexts(c) });
      setConvId(r.conversationId); setText('');
      setMsgs(await listMessages(db, r.conversationId));
      refreshQuota();
    } catch { setFailed(true); } finally { setBusy(false); }
  };
  const report = async (id: string, reason: (typeof REPORT_REASONS)[number]) => {
    if (!db) return;
    await reportMessage(db, id, reason, '').catch(() => null);
    setReporting(null);
    if (convId) setMsgs(await listMessages(db, convId));
  };
  const reset = async () => { if (db && convId) await clearConversation(db, convId); setConvId(null); setMsgs([]); };

  const header = <ScreenHeader title={c.chatTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={c.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!msgs) return (<Screen>{header}<Skeleton height={80} radiusSize={16} style={{ marginBottom: 12 }} /><Skeleton height={80} radiusSize={16} /></Screen>);

  const modeLabel: Record<AssistMode, string> = { qa: c.modeQa, step: c.modeStep, socratic: c.modeSocratic, rephrase: c.modeRephrase };
  const levelLabel: Record<AssistLevel, string> = { simple: c.levelSimple, standard: c.levelStandard, advanced: c.levelAdvanced };

  return (
    <Screen>
      {header}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {quota ? <Text style={styles.muted} accessibilityLiveRegion="polite">{quota}</Text> : null}
        <View style={styles.row}>{ASSIST_MODES.map((m) => <Chip key={m} label={modeLabel[m]} selected={mode === m} onPress={() => setMode(m)} />)}</View>
        {mode === 'rephrase' ? <View style={styles.row}>{ASSIST_LEVELS.map((l) => <Chip key={l} label={levelLabel[l]} selected={level === l} onPress={() => setLevel(l)} />)}</View> : null}
        <ScrollView ref={scroll} style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
          {msgs.length === 0 ? <StateView kind="empty" title={c.emptyTitle} body={c.emptyBody} /> : msgs.map((m) => m.role === 'user' ? (
            <View key={m.id} style={styles.user}><Text style={styles.userText}>{m.content}</Text></View>
          ) : (
            <View key={m.id} style={styles.bot} accessibilityLabel={m.mode === 'remote' ? c.aiBanner : m.mode === 'local' ? c.localBanner : undefined}>
              <Card>
                {m.mode === 'remote' ? <Text style={styles.banner}>{c.aiBanner}</Text> : null}
                {m.mode === 'local' ? <><Text style={styles.banner}>{c.localBanner}</Text><Text style={styles.muted}>{c.localExplain}</Text></> : null}
                {m.mode === 'refusal' ? <Text style={styles.botText}>{m.content}</Text> : null}
                {m.mode === 'remote' ? <Text style={styles.botText}>{m.content}</Text> : null}
                {m.mode === 'local' && m.sources.length === 0 ? <Text style={styles.botText}>{c.noMatch}</Text> : null}
                {m.notices.includes('socratic_withheld') ? <View><Text style={styles.srcTitle}>{c.socraticTitle}</Text><Text style={styles.src}>• {c.socraticQ1}{'\n'}• {c.socraticQ2}{'\n'}• {c.socraticQ3}</Text></View> : null}
                {m.sources.length ? <Text style={styles.srcTitle}>{c.sources}</Text> : null}
                {m.sources.map((s, i) => (
                  <View key={`${s.kind}${s.ref}`}>
                    <Text style={styles.src} onPress={s.url ? () => router.push(s.url as never) : undefined} accessibilityRole={s.url ? 'link' : undefined} accessibilityLabel={`${c.openSource} ${s.title}`}>[{i + 1}] {s.title}</Text>
                    {s.snippet ? <Text style={styles.src}>{s.snippet}</Text> : null}
                  </View>
                ))}
                {m.notices.filter((n) => n !== 'local_only' && n !== 'socratic_withheld' && n !== 'no_match').map((n) => <Text key={n} style={styles.src}>{noticeText(c, n)}</Text>)}
                {m.mode === 'refusal' && m.content === c.refOfficial ? <Button label={c.officialLink} variant="secondary" onPress={() => router.push('/catalog/explore' as never)} style={{ marginTop: spacing.sm }} /> : null}
                {m.mode && m.mode !== 'refusal' ? (m.reported ? <Pill label={c.reported} tone="warning" /> : <Text style={[styles.srcTitle]} onPress={() => setReporting(reporting === m.id ? null : m.id)} accessibilityRole="button" accessibilityLabel={c.report}>{c.report}</Text>) : null}
                {reporting === m.id ? <View style={styles.row}>{REPORT_REASONS.map((r) => <Chip key={r} label={reasonText(c, r)} onPress={() => report(m.id, r)} />)}</View> : null}
              </Card>
            </View>
          ))}
        </ScrollView>
        <View style={styles.inputRow}>
          <TextInput style={styles.input} value={text} onChangeText={setText} placeholder={c.chatPlaceholder} multiline accessibilityLabel={c.chatPlaceholder} placeholderTextColor={colors.faint} />
          <Button label={c.send} onPress={send} loading={busy} disabled={!text.trim()} />
        </View>
        {msgs.length ? <Button label={c.newChat} variant="secondary" onPress={reset} style={{ marginTop: spacing.sm }} /> : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}
