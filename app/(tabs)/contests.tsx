import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { CardGrid, SectionRow, type TileItem } from '../../components/ui/Tiles';
import { HeroCard } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import { FadeIn } from '../../components/ui/Motion';
import { PagesArc } from '../../components/brand/Sun';
import { useApp } from '../../state/AppContext';
import { entriesOfGroup } from '../../features/hub/categories';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  title: { color: colors.text, fontSize: font.title, fontWeight: '900', letterSpacing: -0.5 },
  body: { color: colors.muted, fontSize: font.small, marginTop: spacing.xs, marginBottom: spacing.md, lineHeight: 20 },
  arc: { position: 'absolute', end: -30, top: 10, opacity: 0.5 },
}));

// Onglet « Concours » : catalogue, fiches, calendrier, éligibilité, orientation
export default function ContestsTab() {
  const { styles } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const items: TileItem[] = [...entriesOfGroup('b1'), ...entriesOfGroup('b2')].map((e) => ({
    key: e.id,
    label: e.title(t),
    sub: e.subtitle?.(t),
    icon: e.icon,
    tone: e.tone ?? 'primary',
    onPress: () => router.push(e.route as never),
  }));
  return (
    <Screen tabs>
      <ScreenHeader title={t.hubUi.tabContests} />
      <FadeIn>
        <HeroCard>
          <View style={styles.arc}>
            <PagesArc width={200} height={60} />
          </View>
          <Text style={styles.title}>{t.catalog.title}</Text>
          <Text style={styles.body}>{t.catalog.subtitle}</Text>
          <Button label={t.catalog.title} icon="search" onPress={() => router.push('/catalog' as never)} />
        </HeroCard>
      </FadeIn>
      <SectionRow title={t.hubUi.explore} />
      <CardGrid items={items} />
    </Screen>
  );
}
