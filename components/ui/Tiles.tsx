import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FadeIn, PressableScale } from './Motion';
import { IconTile, toneColors, type Tone } from './Display';
import { elevation, font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const useStyles = makeStyles((colors, mode) => ({
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.md },
  sectionTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '800' },
  sectionAction: { color: colors.primary, fontSize: font.small, fontWeight: '800' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  actionCell: { alignItems: 'center', paddingHorizontal: 4, marginBottom: spacing.md },
  actionLabel: { color: colors.text, fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  gridCell: { width: '50%', paddingHorizontal: 6, marginBottom: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    minHeight: 132,
    ...elevation(colors, mode, 1),
  },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '800', marginTop: spacing.md },
  cardSub: { color: colors.muted, fontSize: font.caption, marginTop: 2, lineHeight: 16 },
  chevron: { position: 'absolute', top: spacing.lg, end: spacing.lg },
  carousel: { paddingEnd: spacing.xl },
  catCard: { width: 148, marginEnd: spacing.md, borderRadius: 22, padding: spacing.lg, minHeight: 124, justifyContent: 'space-between' },
  catTitle: { fontSize: font.small, fontWeight: '800' },
  catSub: { fontSize: 11, fontWeight: '700', marginTop: 2, opacity: 0.8 },
}));

export function SectionRow({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { styles } = useStyles();
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {action && onAction ? (
        <PressableScale onPress={onAction} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={action}>
          <Text style={styles.sectionAction}>{action}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

export type TileItem = { key: string; label: string; icon: string; tone?: Tone; onPress: () => void; sub?: string };

/** Grille d'icônes rondes avec libellé dessous (accès rapide). */
export function ActionGrid({ items, columns = 4 }: { items: TileItem[]; columns?: number }) {
  const { styles } = useStyles();
  return (
    <View style={styles.actionGrid}>
      {items.map((it, i) => (
        <FadeIn key={it.key} delay={Math.min(i, 8) * 45} distance={8} style={{ width: `${100 / columns}%` }}>
          <PressableScale onPress={it.onPress} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={it.label} style={styles.actionCell}>
            <IconTile icon={it.icon as IconName} tone={it.tone ?? 'primary'} size={54} />
            <Text style={styles.actionLabel} numberOfLines={2}>{it.label}</Text>
          </PressableScale>
        </FadeIn>
      ))}
    </View>
  );
}

/** Grille de cartes sur deux colonnes (icône, titre, sous-titre). */
export function CardGrid({ items }: { items: TileItem[] }) {
  const { styles, colors } = useStyles();
  return (
    <View style={styles.grid}>
      {items.map((it, i) => (
        <FadeIn key={it.key} delay={Math.min(i, 10) * 50} distance={10} style={styles.gridCell}>
          <PressableScale onPress={it.onPress} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={it.label} style={styles.card}>
            <IconTile icon={it.icon as IconName} tone={it.tone ?? 'primary'} size={46} />
            <Text style={styles.cardTitle} numberOfLines={2}>{it.label}</Text>
            {it.sub ? <Text style={styles.cardSub} numberOfLines={2}>{it.sub}</Text> : null}
            <Ionicons name="arrow-forward" size={16} color={colors.faint} style={styles.chevron} />
          </PressableScale>
        </FadeIn>
      ))}
    </View>
  );
}

/** Carrousel horizontal de cartes colorées (catégories). */
export function Carousel({ items }: { items: TileItem[] }) {
  const { styles, colors } = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
      {items.map((it, i) => {
        const c = toneColors(colors, it.tone ?? 'primary');
        return (
          <FadeIn key={it.key} delay={Math.min(i, 8) * 50} distance={10}>
            <PressableScale
              onPress={it.onPress}
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel={it.label}
              style={[styles.catCard, { backgroundColor: c.bg }]}
            >
              <Ionicons name={it.icon as IconName} size={30} color={c.fg} />
              <View>
                <Text style={[styles.catTitle, { color: colors.text }]} numberOfLines={2}>{it.label}</Text>
                {it.sub ? <Text style={[styles.catSub, { color: c.fg }]}>{it.sub}</Text> : null}
              </View>
            </PressableScale>
          </FadeIn>
        );
      })}
    </ScrollView>
  );
}


