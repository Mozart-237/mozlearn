import React, { useEffect, useRef } from 'react';
import {
  Animated,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius, spacing } from '../../theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Carte ----------
type CardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Card({ children, onPress, style, accessibilityLabel }: CardProps) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

// ---------- Titre de section ----------
export function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.section}>
      {children}
    </Text>
  );
}

// ---------- Barre de progression ----------
type ProgressProps = {
  value: number; // entre 0 et 1
  height?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function ProgressBar({
  value,
  height = 8,
  color = colors.primary,
  style,
}: ProgressProps) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={[
        {
          height,
          borderRadius: height / 2,
          backgroundColor: colors.cardAlt,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <View
        style={{
          width: `${pct}%` as DimensionValue,
          height: '100%',
          backgroundColor: color,
          borderRadius: height / 2,
        }}
      />
    </View>
  );
}

// ---------- Puce / filtre ----------
type ChipProps = {
  label: string;
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
};

export function Chip({ label, icon, selected = false, onPress }: ChipProps) {
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={16}
          color={selected ? colors.onPrimary : colors.primary}
          style={styles.chipIcon}
        />
      ) : null}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

// ---------- Squelette de chargement ----------
type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radiusSize?: number;
  style?: StyleProp<ViewStyle>;
};

export function Skeleton({
  width = '100%',
  height = 16,
  radiusSize = 8,
  style,
}: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radiusSize,
          backgroundColor: colors.cardAlt,
          opacity,
        },
        style,
      ]}
    />
  );
}

// ---------- Ligne de liste ----------
type ListItemProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  progress?: number;
  right?: React.ReactNode;
  onPress?: () => void;
};

export function ListItem({
  title,
  subtitle,
  icon,
  progress,
  right,
  onPress,
}: ListItemProps) {
  const chevron: IconName = I18nManager.isRTL ? 'chevron-back' : 'chevron-forward';
  return (
    <Card onPress={onPress} style={styles.listItem}>
      {icon ? (
        <View style={styles.iconTile}>
          <Ionicons name={icon} size={22} color={colors.primary} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Text style={styles.itemTitle} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.itemSub} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
        {progress !== undefined ? (
          <ProgressBar value={progress} height={6} style={styles.itemProgress} />
        ) : null}
      </View>
      {right ??
        (onPress ? <Ionicons name={chevron} size={20} color={colors.muted} /> : null)}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.85 },
  section: {
    color: colors.text,
    fontSize: font.subtitle,
    fontWeight: '700',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    marginEnd: spacing.sm,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipIcon: { marginEnd: spacing.sm },
  chipText: { fontSize: font.small, fontWeight: '600' },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    padding: 14,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: 14,
  },
  itemTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  itemSub: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  itemProgress: { marginTop: 10 },
});
