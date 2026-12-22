import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, ThemeToggle } from '../../components/ui/Layout';
import { ListItem } from '../../components/ui/Display';
import { HubList } from '../../components/ui/HubList';
import { useApp } from '../../state/AppContext';
import { font } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  note: { color: colors.faint, fontSize: font.caption, marginTop: 8 },
}));

export default function PracticeTab() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const soon = t.main.comingSoon;

  return (
    <Screen tabs>
      <ScreenHeader title={t.practice.title} subtitle={t.main.practiceIntro} right={<ThemeToggle />} />
      <ListItem
        index={0}
        title={t.exercises.title}
        subtitle={t.exercises.intro}
        icon="flash"
        tone="brand"
        onPress={() => router.push('/exercises')}
      />
      <ListItem
        index={1}
        title={t.practice.pastPapers}
        subtitle={t.study.annalesIntro}
        icon="document-text-outline"
        onPress={() => router.push('/annales')}
      />
      <ListItem
        index={2}
        title={t.study.openNotebook}
        subtitle={t.study.openNotebookHint}
        icon="journal-outline"
        tone="success"
        onPress={() => router.push('/notebook')}
      />
      <HubList placement="practice" startIndex={3} />
      <Text style={styles.note}>{t.learn.exampleBadge}</Text>
    </Screen>
  );
}
