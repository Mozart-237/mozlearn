import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { StateView } from '../../components/ui/Layout';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadProgram } from '../../features/catalog2/repository';
import { Body, Page, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function ProgramScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const w = t.wp_b1;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useLoad((d) => (id ? loadProgram(d, id, lang) : Promise.resolve([])), [id, lang]);
  return (
    <Page title={w.programTitle} subtitle={w.programIntro}>
      <Body state={state}>
        {(sections) => sections.length === 0 ? <StateView kind="empty" title={w.noProgram} /> : (
          <View style={styles.col}>
            {sections.map((s) => (
              <Card key={s.topicId}>
                <Text style={styles.strong}>{s.name}</Text>
                {s.paperKeys.length > 0 && <Text style={styles.small}>{w.forPapers} : {s.paperKeys.join(', ')}</Text>}
                {s.items.map((it, i) => <Text key={i} style={styles.body}>• {it}</Text>)}
              </Card>
            ))}
            <SectionTitle>{w.sourceLabel}</SectionTitle>
            <Text style={styles.small}>{w.programSource}</Text>
          </View>
        )}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700', marginBottom: spacing.xs },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
