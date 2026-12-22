import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadBases, loadFamilies, loadMatrix } from '../../features/catalog2/repository';
import { Body, Page, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function ReferenceScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const w = t.wp_b1;
  const state = useLoad(async (d) => ({ families: await loadFamilies(d, lang), matrix: await loadMatrix(d, lang), bases: await loadBases(d, lang) }), [lang]);
  return (
    <Page title={w.referenceTitle} subtitle={w.unverified}>
      <Body state={state}>
        {(d) => (
          <View style={styles.col}>
            <SectionTitle>{w.familiesTitle}</SectionTitle>
            {d.families.map((f) => (
              <Card key={f.code}><Text style={styles.strong}>{f.code} · {f.name}</Text>{f.papers ? <Text style={styles.small}>{f.papers}</Text> : null}</Card>
            ))}
            <SectionTitle>{w.matrixTitle}</SectionTitle>
            <Text style={styles.small}>{w.matrixLegend}</Text>
            <ScrollView horizontal>
              <View>
                <View style={styles.tr}>
                  <Text style={[styles.label, styles.first]} />
                  {d.matrix.families.map((f) => <Text key={f} style={[styles.th, styles.c]}>{f}</Text>)}
                </View>
                {d.matrix.rows.map((r) => (
                  <View key={r.code} style={styles.tr}>
                    <Text style={[styles.label, styles.first]}>{r.name}</Text>
                    {d.matrix.families.map((f) => (
                      <Text key={f} style={[styles.th, styles.c]} accessibilityLabel={`${r.name} ${f}`}>{r.cells[f] === 'central' ? '●' : r.cells[f] === 'partial' ? '○' : ''}</Text>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
            <SectionTitle>{w.basesRefTitle}</SectionTitle>
            {d.bases.map((b) => (
              <Card key={b.code}>
                <Text style={styles.strong}>{b.code} · {b.name}</Text>
                {b.content ? <Text style={styles.small}>{b.content}</Text> : null}
                {b.covers ? <Text style={styles.small}>{w.coversLabel} : {b.covers}</Text> : null}
              </Card>
            ))}
          </View>
        )}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  tr: { flexDirection: 'row', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  first: { width: 150 },
  c: { width: 40, textAlign: 'center' },
  th: { color: colors.text, fontSize: font.small, fontWeight: '700' },
  label: { color: colors.text, fontSize: font.small },
}));
