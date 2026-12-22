import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Input from '../../../components/ui/Input';
import { Card, Pill } from '../../../components/ui/Display';
import { PressableScale } from '../../../components/ui/Motion';
import RichText from '../../../components/content/RichText';
import { useApp } from '../../../state/AppContext';
import type { QuestionData } from '../../content/questions';
import { font, radius, spacing } from '../../../theme/tokens';
import { makeStyles } from '../../../theme/ThemeContext';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const useStyles = makeStyles((colors) => ({
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: spacing.md, gap: spacing.sm },
  position: { color: colors.muted, fontSize: font.caption, fontWeight: '800' },
  choice: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm },
  letter: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginEnd: spacing.md },
  letterText: { fontSize: font.small, fontWeight: '900' },
  label: { flex: 1 },
  flag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, marginTop: spacing.md },
  flagText: { fontSize: font.small, fontWeight: '700', marginStart: 6 },
  field: { marginTop: spacing.md },
}));

type Props = {
  question: QuestionData;
  position: string;
  /** réponse brute enregistrée : {"choices":[...]} ou {"text":"..."} */
  value: string | null;
  onChange: (raw: string | null) => void;
  flagged: boolean;
  onFlag: () => void;
};

function parse(value: string | null): { choices: string[]; text: string } {
  if (!value) return { choices: [], text: '' };
  try {
    const v = JSON.parse(value) as { choices?: string[]; text?: string };
    return { choices: Array.isArray(v.choices) ? v.choices : [], text: typeof v.text === 'string' ? v.text : '' };
  } catch {
    return { choices: [], text: '' };
  }
}

// Question de concours blanc : pas de correction, on peut changer sa réponse et marquer la question à revoir.
export default function MockQuestion({ question, position, value, onChange, flagged, onFlag }: Props) {
  const { styles, colors } = useStyles();
  const { t } = useApp();
  const c = t.wp_d1;
  const cur = parse(value);
  const hasChoices = question.kind === 'single' || question.kind === 'multiple' || question.kind === 'true_false';

  const toggle = (id: string) => {
    if (question.kind === 'multiple') {
      const next = cur.choices.includes(id) ? cur.choices.filter((x) => x !== id) : [...cur.choices, id];
      onChange(next.length ? JSON.stringify({ choices: next }) : null);
    } else {
      onChange(cur.choices[0] === id ? null : JSON.stringify({ choices: [id] }));
    }
  };

  return (
    <Card>
      <View style={styles.meta}>
        <Text style={styles.position}>{position}</Text>
        {question.kind === 'multiple' ? <Pill label={c.multipleHint} tone="primary" /> : null}
        {!question.reviewed ? <Pill label={t.study.unreviewedShort} tone="warning" /> : null}
      </View>
      <RichText source={question.statement} />
      {hasChoices ? (
        question.choices.map((ch, i) => {
          const on = cur.choices.includes(ch.id);
          return (
            <PressableScale
              key={ch.id}
              onPress={() => toggle(ch.id)}
              scaleTo={0.98}
              accessibilityRole={question.kind === 'multiple' ? 'checkbox' : 'radio'}
              accessibilityState={{ selected: on }}
              style={[styles.choice, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : colors.card }]}
            >
              <View style={[styles.letter, { backgroundColor: on ? colors.primary : colors.cardAlt }]}>
                <Text style={[styles.letterText, { color: on ? '#FFFFFF' : colors.muted }]}>{LETTERS[i] ?? i + 1}</Text>
              </View>
              <View style={styles.label}>
                <RichText source={ch.label} compact />
              </View>
            </PressableScale>
          );
        })
      ) : (
        <View style={styles.field}>
          <Input
            label={t.study.typeAnswer}
            value={cur.text}
            onChangeText={(text) => onChange(text.trim() === '' ? null : JSON.stringify({ text }))}
            keyboardType={question.kind === 'numeric' ? 'decimal-pad' : 'default'}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      )}
      <PressableScale onPress={onFlag} accessibilityRole="button" accessibilityLabel={flagged ? c.unflag : c.flag} style={styles.flag}>
        <Ionicons name={flagged ? 'flag' : 'flag-outline'} size={20} color={flagged ? colors.warning : colors.muted} />
        <Text style={[styles.flagText, { color: flagged ? colors.warning : colors.muted }]}>{flagged ? c.unflag : c.flag}</Text>
      </PressableScale>
    </Card>
  );
}
