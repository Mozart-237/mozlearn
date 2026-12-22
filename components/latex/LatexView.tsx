import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DisplayMath, InlineMathSpans } from './MathRender';
import type { Inline, LatexBlock, LatexDoc } from '../../features/latex/parse';
import type { Annotation } from '../../features/study/annotations';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type MediaInfo = { id: string; kind: string; file: string; caption: string | null; uri: string | null };

type Props = {
  doc: LatexDoc;
  scale: number;
  boxLabels: Record<string, string>;
  annotations?: Map<number, Annotation[]>;
  onBlockPress?: (block: number) => void;
  onBlockLayout?: (block: number, y: number) => void;
  media?: MediaInfo[];
  mediaMissing: { title: string; body: string };
  blockHint?: string;
};

type S = ReturnType<typeof useStyles>['styles'];
type Colors = ReturnType<typeof useStyles>['colors'];

function Spans({ items, scale, styles, colors }: { items: Inline[]; scale: number; styles: S; colors: Colors }) {
  const size = font.body * 1.07 * scale;
  return (
    <>
      {items.map((x, i) => {
        if (x.t === 'br') return <Text key={i}>{'\n'}</Text>;
        if (x.t === 'math') return <InlineMathSpans key={i} nodes={x.nodes} size={size} color={colors.text} muted={colors.muted} />;
        return (
          <Text
            key={i}
            style={[x.b ? styles.bold : null, x.i ? styles.italic : null, x.u ? styles.underline : null, x.code ? styles.code : null, x.raw ? styles.raw : null]}
          >
            {x.v}
          </Text>
        );
      })}
    </>
  );
}

const BOX_KEY: Record<string, string> = {
  theorem: 'boxTheorem', theoreme: 'boxTheorem', definition: 'boxDefinition', proof: 'boxProof', demonstration: 'boxProof',
  example: 'boxExample', exemple: 'boxExample', remark: 'boxRemark', remarque: 'boxRemark', property: 'boxProperty', propriete: 'boxProperty',
  lemma: 'boxLemma', lemme: 'boxLemma', proposition: 'boxProposition', corollary: 'boxCorollary', corollaire: 'boxCorollary',
  exercise: 'boxExercise', exercice: 'boxExercise', methode: 'boxMethod', attention: 'boxWarning', rappel: 'boxRecall',
  notation: 'boxNotation', conjecture: 'boxConjecture', note: 'boxNote',
};

function boxTone(kind: string): 'primary' | 'success' | 'neutral' | 'warning' | 'danger' | 'info' {
  if (['theorem', 'theoreme', 'property', 'propriete', 'lemma', 'lemme', 'proposition', 'corollary', 'corollaire'].includes(kind)) return 'primary';
  if (['definition', 'notation', 'rappel'].includes(kind)) return 'success';
  if (['proof', 'demonstration'].includes(kind)) return 'neutral';
  if (['example', 'exemple', 'exercise', 'exercice', 'methode'].includes(kind)) return 'warning';
  if (kind === 'attention') return 'danger';
  return 'info';
}

function Block({ b, ctx, top }: { b: LatexBlock; ctx: Props & { styles: S; colors: Colors }; top: boolean }) {
  const { styles, colors, scale } = ctx;
  const sp = (items: Inline[]) => <Spans items={items} scale={scale} styles={styles} colors={colors} />;
  const text = { fontSize: font.body * 1.07 * scale, lineHeight: font.body * 1.07 * scale * 1.6 };
  switch (b.t) {
    case 'h': {
      const k = b.level === 1 ? 1.45 : b.level === 2 ? 1.22 : 1.07;
      return (
        <Text accessibilityRole="header" style={[b.level === 1 ? styles.h1 : b.level === 2 ? styles.h2 : styles.h3, { fontSize: font.body * k * scale, lineHeight: font.body * k * scale * 1.3 }]}>
          {sp(b.v)}
        </Text>
      );
    }
    case 'p':
      return <Text style={[styles.p, text]}>{sp(b.v)}</Text>;
    case 'list':
      return (
        <View style={styles.list}>
          {b.items.map((it, i) => (
            <View key={i} style={styles.li}>
              <Text style={[styles.bullet, text]}>{b.ordered ? `${i + 1}.` : '•'}</Text>
              <Text style={[styles.p, styles.liText, text]}>{sp(it)}</Text>
            </View>
          ))}
        </View>
      );
    case 'math':
      return <DisplayMath nodes={b.nodes} size={font.body * 1.27 * scale} />;
    case 'box': {
      const tone = boxTone(b.kind);
      const c = tone === 'neutral' ? colors.muted : tone === 'primary' ? colors.primary : tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : colors.info;
      const bg = tone === 'neutral' ? colors.cardAlt : tone === 'primary' ? colors.primarySoft : tone === 'success' ? colors.successSoft : tone === 'warning' ? colors.warningSoft : tone === 'danger' ? colors.dangerSoft : colors.cardAlt;
      const label = ctx.boxLabels[BOX_KEY[b.kind] ?? 'boxNote'] ?? b.kind;
      return (
        <View style={[styles.box, { backgroundColor: bg, borderStartColor: c }]}>
          <Text style={[styles.boxTitle, { color: c, fontSize: font.small * scale }]} accessibilityRole="header">
            {label}
            {b.title ? <Text style={styles.boxSub}>{' — '}{sp(b.title)}</Text> : null}
          </Text>
          {b.blocks.map((x, i) => <Block key={i} b={x} ctx={ctx} top={false} />)}
          {b.kind === 'proof' || b.kind === 'demonstration' ? <Text style={[styles.qed, { color: c }]}>∎</Text> : null}
        </View>
      );
    }
    case 'media': {
      const m = (ctx.media ?? []).find((x) => x.id === b.file);
      const caption = b.caption ?? m?.caption ?? null;
      return (
        <View style={styles.media}>
          {m?.uri && m.kind === 'image' ? (
            <Image source={{ uri: m.uri }} style={styles.image} contentFit="contain" accessibilityLabel={caption ?? undefined} />
          ) : (
            <View style={styles.mediaMissing} accessible accessibilityLabel={`${ctx.mediaMissing.title}. ${ctx.mediaMissing.body}`}>
              <Ionicons name="image-outline" size={26} color={colors.muted} />
              <Text style={styles.mediaTitle}>{ctx.mediaMissing.title}</Text>
              <Text style={styles.mediaBody}>{ctx.mediaMissing.body}</Text>
            </View>
          )}
          {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </View>
      );
    }
  }
  void top;
}

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export default function LatexView(props: Props) {
  const { styles, colors } = useStyles();
  const { doc, annotations, onBlockPress, onBlockLayout } = props;
  const ctx = { ...props, styles, colors };
  const tone: Record<string, string> = { yellow: colors.brand, green: colors.success, blue: colors.info, pink: colors.danger };
  return (
    <View>
      {doc.blocks.map((b, i) => {
        const ann = annotations?.get(i) ?? [];
        const hl = ann.find((a) => a.kind === 'highlight');
        const notes = ann.filter((a) => a.kind === 'note');
        const bookmark = ann.some((a) => a.kind === 'bookmark');
        return (
          <Pressable
            key={i}
            onPress={onBlockPress ? () => onBlockPress(i) : undefined}
            onLayout={onBlockLayout ? (e) => onBlockLayout(i, e.nativeEvent.layout.y) : undefined}
            accessibilityRole={onBlockPress ? 'button' : undefined}
            accessibilityHint={onBlockPress ? props.blockHint : undefined}
            style={[styles.blockWrap, hl ? { backgroundColor: withAlpha(tone[hl.color ?? 'yellow'] ?? colors.brand, 0.24) } : null]}
          >
            {bookmark || notes.length > 0 ? (
              <View style={styles.marks} pointerEvents="none">
                {bookmark ? <Ionicons name="bookmark" size={16} color={colors.brand} /> : null}
                {notes.length > 0 ? <Ionicons name="chatbubble-ellipses" size={16} color={colors.primary} /> : null}
              </View>
            ) : null}
            <Block b={b} ctx={ctx} top />
            {notes.map((nn) => (
              <View key={nn.id} style={styles.noteBubble}>
                <Text style={styles.noteText}>{nn.note}</Text>
              </View>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  blockWrap: { borderRadius: radius.sm, paddingHorizontal: 4, marginHorizontal: -4, marginBottom: 2 },
  marks: { position: 'absolute', end: 0, top: 2, flexDirection: 'row', gap: 4, zIndex: 1 },
  h1: { color: colors.text, fontWeight: '900', marginTop: spacing.lg, marginBottom: spacing.sm },
  h2: { color: colors.primary, fontWeight: '800', marginTop: spacing.lg, marginBottom: spacing.xs },
  h3: { color: colors.text, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.xs },
  p: { color: colors.text, marginBottom: spacing.sm },
  bold: { fontWeight: '800' },
  italic: { fontStyle: 'italic' },
  underline: { textDecorationLine: 'underline' },
  code: { fontFamily: 'monospace', backgroundColor: colors.cardAlt },
  raw: { color: colors.muted, fontStyle: 'italic' },
  list: { marginBottom: spacing.sm },
  li: { flexDirection: 'row', alignItems: 'flex-start' },
  bullet: { color: colors.primary, marginEnd: spacing.sm, minWidth: 18 },
  liText: { flex: 1, marginBottom: 4 },
  box: { borderStartWidth: 4, borderRadius: radius.sm, padding: spacing.md, marginVertical: spacing.sm },
  boxTitle: { fontWeight: '900', letterSpacing: 0.3, textTransform: 'uppercase', marginBottom: spacing.xs },
  boxSub: { fontWeight: '600', textTransform: 'none', color: colors.text },
  qed: { alignSelf: 'flex-end', fontSize: font.subtitle, fontWeight: '900' },
  media: { marginVertical: spacing.md, alignItems: 'center' },
  image: { width: '100%', height: 200 },
  mediaMissing: { alignSelf: 'stretch', alignItems: 'center', padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.cardAlt },
  mediaTitle: { color: colors.text, fontWeight: '800', fontSize: font.small, marginTop: spacing.xs },
  mediaBody: { color: colors.muted, fontSize: font.caption, textAlign: 'center', marginTop: 2 },
  caption: { color: colors.muted, fontSize: font.small, fontStyle: 'italic', marginTop: spacing.xs, textAlign: 'center' },
  noteBubble: { backgroundColor: colors.primarySoft, borderRadius: radius.sm, padding: spacing.sm, marginTop: 4, marginBottom: spacing.sm, borderStartWidth: 3, borderStartColor: colors.primary },
  noteText: { color: colors.text, fontSize: font.small, lineHeight: 19 },
}));
