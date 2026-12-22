import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { StateView } from '../../components/ui/Layout';
import { Chip } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listChoices, loadCompareInputs } from '../../features/catalog2/repository';
import { COMPARE_ROWS, MAX_COMPARE, cellText, compareExams, rowDiffers } from '../../features/catalog2/compare';
import { Body, Page, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function CompareScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const w = t.wp_b1;
  const [picked, setPicked] = useState<string[] | null>(null);
  const state = useLoad(async (d) => {
    const ids = await listChoices(d);
    return { ids, inputs: await loadCompareInputs(d, ids, lang) };
  }, [lang]);

  return (
    <Page title={w.compareTitle} subtitle={w.compareHint}>
      <Body state={state}>
        {(d) => {
          if (d.inputs.length < 2) return <StateView kind="empty" title={w.needTwo} body={w.compareHint} />;
          const sel = picked ?? d.inputs.slice(0, MAX_COMPARE).map((i) => i.examId);
          const cols = compareExams(d.inputs.filter((i) => sel.includes(i.examId)));
          const toggle = (id: string) => {
            if (sel.includes(id)) setPicked(sel.filter((x) => x !== id));
            else if (sel.length < MAX_COMPARE) setPicked([...sel, id]);
          };
          return (
            <View style={styles.col}>
              <View style={styles.wrap}>
                {d.inputs.map((i) => <Chip key={i.examId} label={i.name} selected={sel.includes(i.examId)} onPress={() => toggle(i.examId)} />)}
              </View>
              {sel.length >= MAX_COMPARE && <Text style={styles.small}>{w.compareMax}</Text>}
              <ScrollView horizontal>
                <View>
                  <View style={styles.tr}>
                    <Text style={[styles.th, styles.first]} />
                    {cols.map((c) => <Text key={c.examId} style={[styles.th, styles.cell]}>{c.name}</Text>)}
                  </View>
                  {COMPARE_ROWS.map((r) => {
                    const diff = rowDiffers(cols, r);
                    return (
                      <View key={r} style={[styles.tr, diff && styles.diff]} accessibilityLabel={diff ? `${(w.cmpRows as Record<string, string>)[r]}, ${w.differs}` : undefined}>
                        <Text style={[styles.label, styles.first]}>{(w.cmpRows as Record<string, string>)[r]}</Text>
                        {cols.map((c) => <Text key={c.examId} style={[styles.txt, styles.cell]}>{r === 'rel' ? w.reliability[c.rel] : r === 'pop' ? '★'.repeat(c.pop) || w.notProvided : cellText(c, r) ?? w.notProvided}</Text>)}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
              <Text style={styles.small}>{w.cmpDifficulty}</Text>
            </View>
          );
        }}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tr: { flexDirection: 'row', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  diff: { backgroundColor: colors.primarySoft },
  first: { width: 140, paddingEnd: spacing.sm },
  cell: { width: 140, paddingEnd: spacing.sm },
  th: { color: colors.text, fontWeight: '700', fontSize: font.small },
  label: { color: colors.muted, fontSize: font.small },
  txt: { color: colors.text, fontSize: font.small },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
