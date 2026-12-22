import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { SectionTitle } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApp } from '../../state/AppContext';
import { checkPackText, exportPack, importPackText, requireUser } from '../../features/ecosystem/repository';
import { deniedText } from '../../features/guardian/labels';
import { fill } from '../../features/community/labels';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginTop: spacing.xs },
  err: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
  ok: { color: colors.success, fontSize: font.small, marginVertical: spacing.sm },
  box: { color: colors.text, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, fontSize: font.small, minHeight: 120, textAlignVertical: 'top' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function PacksScreen() {
  const { styles, colors } = useStyles();
  const { t, db, lang } = useApp();
  const c = t.wp_g3;
  const router = useRouter();
  const [subject, setSubject] = useState(''); const [out, setOut] = useState(''); const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const doExport = async () => {
    const r = await exportPack(db!, subject.trim(), lang);
    if (!r.ok) { setMsg({ ok: false, text: deniedText(t, r.reason) }); setOut(''); return; }
    const p = r.pack as { topics: unknown[]; flashcards: unknown[] };
    setOut(JSON.stringify(r.pack, null, 2)); setMsg({ ok: true, text: fill(c.pExported, { n: p.topics.length + p.flashcards.length }) });
  };
  const check = () => {
    const r = checkPackText(text);
    setMsg(r.ok ? { ok: true, text: fill(c.pValid, { n: Object.values(r.counts).reduce((a, b) => a + b, 0) }) } : { ok: false, text: fill(c.pInvalid, { e: r.errors.slice(0, 3).map((e) => `${e.path} ${e.message}`.trim()).join(' ; ') }) });
  };
  const doImport = async () => {
    const r = await importPackText(db!, await requireUser(db!), text);
    setMsg(r.ok ? { ok: true, text: c.pDone } : { ok: false, text: fill(c.pInvalid, { e: r.errors.slice(0, 3).map((e) => `${e.path} ${e.message}`.trim()).join(' ; ') }) });
  };
  return (
    <Screen>
      <ScreenHeader title={c.pTitle} onBack={() => router.back()} backLabel={c.back} />
      <Text style={styles.muted}>{c.pIntro}</Text>
      <View style={styles.gap}>
        <SectionTitle>{c.pExport}</SectionTitle>
        <Input label={c.pSubject} value={subject} onChangeText={setSubject} autoCapitalize="none" maxLength={64} />
        <Button label={c.pExport} onPress={doExport} disabled={!subject.trim()} />
        {out ? <TextInput style={styles.box} value={out} multiline editable={false} accessibilityLabel={c.pExport} /> : null}
      </View>
      <View style={styles.gap}>
        <SectionTitle>{c.pImport}</SectionTitle>
        <TextInput style={styles.box} value={text} onChangeText={setText} multiline placeholder={c.pPaste} placeholderTextColor={colors.muted} accessibilityLabel={c.pPaste} autoCapitalize="none" autoCorrect={false} />
        <View style={styles.row}><Button label={c.pCheck} variant="ghost" onPress={check} disabled={!text.trim()} /><Button label={c.pImport} onPress={doImport} disabled={!text.trim()} /></View>
      </View>
      {msg ? <Text style={msg.ok ? styles.ok : styles.err} accessibilityLiveRegion="polite">{msg.text}</Text> : null}
    </Screen>
  );
}
