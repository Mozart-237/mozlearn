import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { ListItem } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { colors, font } from '../../theme/tokens';

export default function PracticeTab() {
  const { t } = useApp();
  const router = useRouter();
  const soon = t.main.comingSoon;

  return (
    <Screen tabs>
      <ScreenHeader title={t.practice.title} subtitle={t.main.practiceIntro} />
      <ListItem title={t.practice.quiz} subtitle={soon} icon="help-circle-outline" />
      <ListItem
        title={t.practice.pastPapers}
        subtitle={t.study.annalesIntro}
        icon="document-text-outline"
        onPress={() => router.push('/annales')}
      />
      <ListItem
        title={t.study.openNotebook}
        subtitle={t.study.openNotebookHint}
        icon="journal-outline"
        onPress={() => router.push('/notebook')}
      />
      <ListItem title={t.practice.mockExams} subtitle={soon} icon="stopwatch-outline" />
      <ListItem title={t.practice.written} subtitle={soon} icon="create-outline" />
      <ListItem title={t.practice.oral} subtitle={soon} icon="mic-outline" />
      <Text style={{ color: colors.faint, fontSize: font.caption, marginTop: 8 }}>
        {t.learn.exampleBadge}
      </Text>
    </Screen>
  );
}
