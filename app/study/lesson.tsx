import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView, ThemeToggle } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Chip, Skeleton } from '../../components/ui/Display';
import { PressableScale } from '../../components/ui/Motion';
import RichText from '../../components/content/RichText';
import LatexView from '../../components/latex/LatexView';
import { useApp } from '../../state/AppContext';
import { parseLatex } from '../../features/latex/parse';
import { setLessonCompleted } from '../../features/content/repository';
import {
  addAnnotation, clampScale, listLessonAnnotations, loadReaderPrefs, loadStudyLesson, removeAnnotation, resolveMedia, saveReaderScale,
  toggleBookmark, updateNote, type StudyLesson,
} from '../../features/study/repository';
import { HIGHLIGHT_COLORS, indexByBlock, type Annotation } from '../../features/study/annotations';
import { blockPlain } from '../../features/latex/parse';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function LessonReader() {
  const { styles, colors } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_c1;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [lesson, setLesson] = useState<StudyLesson | null | undefined>(undefined);
  const [scale, setScale] = useState(1);
  const [anns, setAnns] = useState<Annotation[]>([]);
  const [media, setMedia] = useState<{ id: string; kind: string; file: string; caption: string | null; uri: string | null }[]>([]);
  const [tocOpen, setTocOpen] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [noteText, setNoteText] = useState('');
  const [noteErr, setNoteErr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const ys = useRef<Record<number, number>>({});

  const load = useCallback(async () => {
    if (!db || !id) return;
    try {
      const l = await loadStudyLesson(db, id, lang);
      setLesson(l);
      if (!l) return;
      setScale((await loadReaderPrefs(db)).scale);
      setAnns(await listLessonAnnotations(db, id));
      setMedia(await Promise.all(l.media.map(async (m) => ({ ...m, uri: await resolveMedia(db, l.packId, m.file) }))));
      const p = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM lesson_progress WHERE lesson_id = ? AND status = 'completed'", [id]);
      setDone((p?.n ?? 0) > 0);
    } catch {
      setLesson(null);
    }
  }, [db, id, lang]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const doc = useMemo(() => (lesson && lesson.format === 'latex' ? parseLatex(lesson.body) : null), [lesson]);
  const byBlock = useMemo(() => indexByBlock(anns), [anns]);
  const unsupported = doc ? Object.values(doc.unsupported).reduce((s, n) => s + n, 0) : 0;
  const boxLabels = c as unknown as Record<string, string>;

  const changeScale = async (delta: number) => {
    const next = clampScale(scale + delta);
    setScale(next);
    if (db) await saveReaderScale(db, next).catch(() => undefined);
  };
  const guard = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      setAnns(await listLessonAnnotations(db!, id!));
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setError(m === 'no_user' ? c.needProfile : m === 'empty' ? c.noteEmpty : m === 'too_long' ? c.noteTooLong : t.states.errorTitle);
    }
  };

  const header = (
    <ScreenHeader title={lesson?.title ?? c.hubStudyTitle} subtitle={lesson ? lesson.topicName : undefined} onBack={() => router.back()} backLabel={t.common.back} right={<ThemeToggle />} />
  );
  if (lesson === undefined) return <Screen>{header}<Skeleton height={220} radiusSize={16} /></Screen>;
  if (lesson === null) return <Screen>{header}<StateView kind="error" title={c.lessonNotFound} actionLabel={t.common.back} onAction={() => router.back()} /></Screen>;

  const selAnns = sel !== null ? byBlock.get(sel) ?? [] : [];
  const selQuote = sel !== null && doc ? blockPlain(doc.blocks[sel]) : '';
  const hasBookmark = selAnns.some((a) => a.kind === 'bookmark');
  const existingNote = selAnns.find((a) => a.kind === 'note');
  const closeSheet = () => { setSel(null); setNoteText(''); setNoteErr(null); setError(null); };
  const go = (target: string | null) => target && router.replace({ pathname: '/study/lesson', params: { id: target } });
  const prov = lesson.provenance;

  return (
    <Screen scroll={false} padded={false}>
      <View style={styles.pad}>{header}</View>
      <View style={styles.toolbar}>
        <PressableScale accessibilityRole="button" accessibilityLabel={c.readerSmaller} onPress={() => changeScale(-0.1)} style={styles.tool}><Text style={styles.toolSmall}>A</Text></PressableScale>
        <Text style={styles.scale} accessibilityLabel={c.readerSize}>{Math.round(scale * 100)}%</Text>
        <PressableScale accessibilityRole="button" accessibilityLabel={c.readerLarger} onPress={() => changeScale(0.1)} style={styles.tool}><Text style={styles.toolBig}>A</Text></PressableScale>
        <View style={styles.flex} />
        {doc ? (
          <PressableScale accessibilityRole="button" accessibilityLabel={c.toc} onPress={() => setTocOpen(true)} style={styles.tool}>
            <Ionicons name="list-outline" size={22} color={colors.primary} />
          </PressableScale>
        ) : null}
      </View>
      <ScrollView ref={scroller} style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!lesson.reviewed ? (
          <Card style={styles.notice}>
            <Text style={styles.noticeTitle}>{c.aiBanner}</Text>
            <Text style={styles.noticeBody}>{c.aiBannerBody}</Text>
            <Text style={styles.prov}>
              {`${c.provenanceModel} : ${prov?.model ?? c.provenanceUnknown} · ${c.provenanceDate} : ${prov?.date ?? c.provenanceUnknown}`}
              {prov?.pack ? ` · ${c.provenancePack} : ${prov.pack}${prov.packVersion ? ` v${prov.packVersion}` : ''}` : ''}
            </Text>
          </Card>
        ) : null}
        {unsupported > 0 ? <Text style={styles.unsupported}>{`${unsupported} ${c.unsupportedNotice}`}</Text> : null}

        {doc ? (
          <View onLayout={() => undefined}>
            <LatexView
              doc={doc}
              scale={scale}
              boxLabels={boxLabels}
              annotations={byBlock}
              media={media}
              mediaMissing={{ title: c.mediaMissing, body: c.mediaMissingBody }}
              blockHint={c.blockActions}
              onBlockPress={(b) => { setSel(b); setNoteText(''); }}
              onBlockLayout={(b, y) => { ys.current[b] = y; }}
            />
          </View>
        ) : (
          <RichText source={lesson.body} />
        )}

        {error && sel === null ? <Text style={styles.error}>{error}</Text> : null}
        <Button
          label={done ? t.study.markUndone : t.study.markDone}
          icon={done ? 'close-circle-outline' : 'checkmark-circle-outline'}
          variant={done ? 'secondary' : 'primary'}
          onPress={async () => {
            try { await setLessonCompleted(db!, lesson.id, !done); await load(); } catch (e) { setError(e instanceof Error && e.message === 'no_user' ? c.needProfile : t.states.errorTitle); }
          }}
          fullWidth
          style={styles.cta}
        />
        <View style={styles.nav}>
          <Button label={t.study.prevLesson} variant="ghost" disabled={!lesson.prevId} onPress={() => go(lesson.prevId)} />
          <Button label={t.study.nextLesson} variant="ghost" disabled={!lesson.nextId} onPress={() => go(lesson.nextId)} />
        </View>
      </ScrollView>

      {/* Sommaire */}
      <Modal visible={tocOpen} transparent animationType="slide" onRequestClose={() => setTocOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setTocOpen(false)} accessibilityLabel={c.tocClose} accessibilityRole="button" />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{c.toc}</Text>
          <ScrollView>
            {doc && doc.toc.length > 0 ? doc.toc.map((e, i) => (
              <Pressable key={i} accessibilityRole="button" style={[styles.tocRow, { paddingStart: spacing.md * e.level }]}
                onPress={() => { setTocOpen(false); scroller.current?.scrollTo({ y: Math.max(0, (ys.current[e.block] ?? 0) + 120), animated: true }); }}>
                <Text style={[styles.tocText, e.level === 1 ? styles.tocTop : null]}>{e.title}</Text>
              </Pressable>
            )) : <Text style={styles.noticeBody}>{c.tocEmpty}</Text>}
          </ScrollView>
          <Button label={t.common.close} variant="secondary" onPress={() => setTocOpen(false)} fullWidth />
        </View>
      </Modal>

      {/* Annoter un passage */}
      <Modal visible={sel !== null} transparent animationType="slide" onRequestClose={closeSheet}>
        <Pressable style={styles.backdrop} onPress={closeSheet} accessibilityRole="button" accessibilityLabel={t.common.close} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{c.blockActions}</Text>
          <Text style={styles.quote} numberOfLines={3}>{selQuote}</Text>
          <View style={styles.chips}>
            {HIGHLIGHT_COLORS.map((col) => (
              <Chip key={col} label={`${c.highlight} · ${col}`} icon="color-fill-outline" selected={selAnns.some((a) => a.kind === 'highlight' && a.color === col)}
                onPress={() => guard(async () => {
                  for (const a of selAnns.filter((x) => x.kind === 'highlight')) await removeAnnotation(db!, a.id);
                  if (!selAnns.some((a) => a.kind === 'highlight' && a.color === col)) await addAnnotation(db!, lesson.id, 'highlight', sel!, selQuote, { color: col });
                })} />
            ))}
          </View>
          <Input label={existingNote ? c.editNote : c.noteLabel} value={noteText} onChangeText={(v) => { setNoteText(v); setNoteErr(null); }}
            placeholder={existingNote?.note ?? c.notePlaceholder} multiline error={noteErr ?? undefined} maxLength={2100} />
          <Button label={c.noteSave} icon="save-outline" fullWidth
            onPress={() => guard(async () => {
              if (existingNote) await updateNote(db!, existingNote.id, noteText);
              else await addAnnotation(db!, lesson.id, 'note', sel!, selQuote, { note: noteText });
              setNoteText('');
            })} />
          <View style={styles.sheetRow}>
            <Button label={hasBookmark ? c.bookmarkRemove : c.bookmarkAdd} icon={hasBookmark ? 'bookmark' : 'bookmark-outline'} variant="secondary"
              onPress={() => guard(() => toggleBookmark(db!, lesson.id, sel!, selQuote))} />
            {selAnns.length > 0 ? (
              <Button label={c.removeMark} icon="trash-outline" variant="ghost"
                onPress={() => guard(async () => { for (const a of selAnns.filter((x) => x.kind !== 'bookmark')) await removeAnnotation(db!, a.id); })} />
            ) : null}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={t.common.close} variant="ghost" onPress={closeSheet} fullWidth />
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  pad: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  tool: { minWidth: 44, minHeight: 44, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  toolSmall: { color: colors.primary, fontSize: font.small, fontWeight: '900' },
  toolBig: { color: colors.primary, fontSize: font.title, fontWeight: '900' },
  scale: { color: colors.muted, fontSize: font.small, fontWeight: '700', minWidth: 44, textAlign: 'center' },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  notice: { borderColor: colors.warning, marginBottom: spacing.lg },
  noticeTitle: { color: colors.warning, fontSize: font.body, fontWeight: '800' },
  noticeBody: { color: colors.muted, fontSize: font.small, marginTop: 4, lineHeight: 20 },
  prov: { color: colors.muted, fontSize: font.caption, marginTop: spacing.sm },
  unsupported: { color: colors.muted, fontSize: font.caption, marginBottom: spacing.sm, fontStyle: 'italic' },
  error: { color: colors.danger, fontSize: font.small, marginTop: spacing.md },
  cta: { marginTop: spacing.xl },
  nav: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.xl, maxHeight: '85%', gap: spacing.md },
  sheetTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '900' },
  quote: { color: colors.muted, fontSize: font.small, fontStyle: 'italic' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sheetRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  tocRow: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  tocText: { color: colors.text, fontSize: font.body },
  tocTop: { fontWeight: '800', color: colors.primary },
}));
