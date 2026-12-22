import React from 'react';
import { Text, View } from 'react-native';
import { Card, Chip, Pill } from '../../../components/ui/Display';
import { font, spacing } from '../../../theme/tokens';
import { makeStyles } from '../../../theme/ThemeContext';
import type { Messages } from '../../../i18n';
import { LEVELS, type Criterion } from '../logic';
import { critLabel, levelLabels } from './labels';

const useStyles = makeStyles((colors) => ({
  crit: { color: colors.text, fontSize: font.body, fontWeight: '700', marginBottom: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  note: { color: colors.muted, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
}));

/** Grille d'auto-évaluation : un critère = une rangée de niveaux 0..4. */
export default function RubricForm({ c, criteria, scores, onChange, generic }: { c: Messages['wp_d2']; criteria: Criterion[]; scores: Record<string, number>; onChange: (s: Record<string, number>) => void; generic: boolean }) {
  const { styles } = useStyles();
  const labels = levelLabels(c);
  return (
    <View>
      <View style={styles.row}>
        <Pill label={generic ? c.genericRubric : c.officialRubric} tone="warning" icon="information-circle-outline" />
      </View>
      {criteria.map((cr) => (
        <Card key={cr.id} style={{ marginBottom: spacing.md }}>
          <Text style={styles.crit}>{critLabel(c, cr)}</Text>
          <View style={styles.row}>
            {Array.from({ length: LEVELS + 1 }, (_, v) => (
              <Chip key={v} label={`${v} · ${labels[v]}`} selected={scores[cr.id] === v} onPress={() => onChange({ ...scores, [cr.id]: v })} />
            ))}
          </View>
        </Card>
      ))}
    </View>
  );
}
