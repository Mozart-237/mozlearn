import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { toUnicode, type MathNode } from '../../features/content/math';
import { makeStyles } from '../../theme/ThemeContext';

// Dessine une formule : fractions empilées, racines, exposants et indices
export function MathNodes({ nodes, size }: { nodes: MathNode[]; size: number }) {
  const { styles } = useStyles();
  return (
    <View style={styles.row}>
      {nodes.map((n, i) => {
        if (n.t === 'text') {
          return (
            <Text key={i} style={[styles.text, { fontSize: size }]}>
              {n.v}
            </Text>
          );
        }
        if (n.t === 'frac') {
          return (
            <View key={i} style={styles.frac}>
              <MathNodes nodes={n.n} size={size * 0.9} />
              <View style={styles.bar} />
              <MathNodes nodes={n.d} size={size * 0.9} />
            </View>
          );
        }
        if (n.t === 'sqrt') {
          return (
            <View key={i} style={styles.row}>
              {n.idx ? <Text style={[styles.text, { fontSize: size * 0.6 }]}>{toUnicode(n.idx)}</Text> : null}
              <Text style={[styles.text, { fontSize: size * 1.15 }]}>√</Text>
              <View style={styles.radicand}>
                <MathNodes nodes={n.x} size={size} />
              </View>
            </View>
          );
        }
        if (n.t === 'sup') {
          return (
            <View key={i} style={styles.sup}>
              <Text style={[styles.text, { fontSize: size * 0.65 }]}>{toUnicode(n.x)}</Text>
            </View>
          );
        }
        return (
          <View key={i} style={styles.sub}>
            <Text style={[styles.text, { fontSize: size * 0.65 }]}>{toUnicode(n.x)}</Text>
          </View>
        );
      })}
    </View>
  );
}

// Formule affichée seule sur sa ligne (défile si elle est trop large)
export default function MathView({ nodes, size = 20 }: { nodes: MathNode[]; size?: number }) {
  const { styles } = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.display}
    >
      <MathNodes nodes={nodes} size={size} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', direction: 'ltr' },
  text: { color: colors.text },
  frac: { alignItems: 'center', marginHorizontal: 3 },
  bar: { height: 1, alignSelf: 'stretch', backgroundColor: colors.text, marginVertical: 2 },
  radicand: { borderTopWidth: 1, borderTopColor: colors.text, paddingHorizontal: 2 },
  sup: { alignSelf: 'flex-start' },
  sub: { alignSelf: 'flex-end' },
  scroll: { marginVertical: 6 },
  display: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4 },
}));
