import React from 'react';
import { Text } from 'react-native';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { ListItem } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { colors, font } from '../../theme/tokens';

export default function PracticeTab() {
  const { t } = useApp();
  const soon = t.main.comingSoon;

  return (
    <Screen tabs>
      <ScreenHeader title={t.practice.title} subtitle={t.main.practiceIntro} />
      <ListItem title={t.practice.quiz} subtitle={soon} icon="help-circle-outline" />
      <ListItem title={t.practice.pastPapers} subtitle={soon} icon="document-text-outline" />
      <ListItem title={t.practice.mockExams} subtitle={soon} icon="stopwatch-outline" />
      <ListItem title={t.practice.written} subtitle={soon} icon="create-outline" />
      <ListItem title={t.practice.oral} subtitle={soon} icon="mic-outline" />
      <Text style={{ color: colors.faint, fontSize: font.caption, marginTop: 8 }}>
        {t.learn.exampleBadge}
      </Text>
    </Screen>
  );
}
