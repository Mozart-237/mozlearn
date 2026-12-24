import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, ThemeToggle } from '../../components/ui/Layout';
import { CardGrid, type TileItem } from '../../components/ui/Tiles';
import { hubEntries } from '../../features/hub/registry';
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
  const items: TileItem[] = [
    { key: 'ex', label: t.exercises.title, sub: t.exercises.intro, icon: 'flash', tone: 'brand', onPress: () => router.push('/exercises') },
    { key: 'an', label: t.practice.pastPapers, sub: t.study.annalesIntro, icon: 'document-text', tone: 'primary', onPress: () => router.push('/annales') },
    { key: 'nb', label: t.study.openNotebook, sub: t.study.openNotebookHint, icon: 'journal', tone: 'success', onPress: () => router.push('/notebook') },
    ...hubEntries('practice').map((e) => ({
      key: e.id,
      label: e.title(t),
      sub: e.subtitle?.(t),
      icon: e.icon,
      tone: e.tone ?? ('primary' as const),
      onPress: () => router.push(e.route as never),
    })),
  ];

  return (
    <Screen tabs>
      <ScreenHeader title={t.practice.title} subtitle={t.main.practiceIntro} right={<ThemeToggle />} />
      <CardGrid items={items} />
      <Text style={styles.note}>{t.learn.exampleBadge}</Text>
    </Screen>
  );
}
