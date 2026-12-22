import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import MathView from './MathView';
import { parseRichText, type Inline } from '../../features/content/richtext';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

function spans(items: Inline[], styles: ReturnType<typeof useStyles>['styles']) {
  return items.map((s, i) =>
    s.t === 'math' ? (
      <Text key={i} style={styles.math}>
        {s.v}
      </Text>
    ) : (
      <Text key={i} style={[s.bold ? styles.bold : null, s.italic ? styles.italic : null]}>
        {s.v}
      </Text>
    ),
  );
}

// Affiche un cours, une fiche de formules, un énoncé ou une explication
export default function RichText({ source, compact = false }: { source: string; compact?: boolean }) {
  const { styles } = useStyles();
  const blocks = useMemo(() => parseRichText(source), [source]);
  return (
    <View>
      {blocks.map((b, i) => {
        if (b.t === 'h') {
          return (
            <Text key={i} accessibilityRole="header" style={b.level === 1 ? styles.h1 : styles.h2}>
              {spans(b.v, styles)}
            </Text>
          );
        }
        if (b.t === 'p') {
          return (
            <Text key={i} style={[styles.p, compact ? styles.compact : null]}>
              {spans(b.v, styles)}
            </Text>
          );
        }
        if (b.t === 'ul') {
          return (
            <View key={i} style={styles.ul}>
              {b.items.map((item, j) => (
                <View key={j} style={styles.li}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={[styles.p, styles.liText]}>{spans(item, styles)}</Text>
                </View>
              ))}
            </View>
          );
        }
        if (b.t === 'note') {
          return (
            <View key={i} style={styles.note}>
              <Text style={styles.noteText}>{spans(b.v, styles)}</Text>
            </View>
          );
        }
        return <MathView key={i} nodes={b.nodes} size={compact ? 17 : 20} />;
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  h1: { color: colors.text, fontSize: font.title, fontWeight: '800', marginBottom: spacing.md },
  h2: { color: colors.primary, fontSize: font.subtitle, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
  p: { color: colors.text, fontSize: font.body, lineHeight: 24, marginBottom: spacing.sm },
  compact: { marginBottom: spacing.xs },
  bold: { fontWeight: '800' },
  italic: { fontStyle: 'italic' },
  math: { color: colors.accent, fontWeight: '600' },
  ul: { marginBottom: spacing.sm },
  li: { flexDirection: 'row', alignItems: 'flex-start' },
  bullet: { color: colors.primary, fontSize: font.body, lineHeight: 24, marginEnd: spacing.sm },
  liText: { flex: 1, marginBottom: 4 },
  note: {
    backgroundColor: colors.cardAlt,
    borderStartWidth: 3,
    borderStartColor: colors.primary,
    borderRadius: 8,
    padding: spacing.md,
    marginVertical: spacing.sm,
  },
  noteText: { color: colors.text, fontSize: font.body, lineHeight: 23 },
}));
