import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  I18nManager,
  Pressable,
  Text,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FadeIn, PressableScale } from './Motion';
import { elevation, font, radius, spacing } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
export type Tone = 'primary' | 'brand' | 'success' | 'warning' | 'danger';

const useStyles = makeStyles((colors, mode) => ({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation(colors, mode, 1),
  },
  section: {
    color: colors.text,
    fontSize: font.subtitle,
    fontWeight: '800',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    marginEnd: spacing.sm,
    marginBottom: spacing.sm,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipIcon: { marginEnd: spacing.sm },
  chipText: { fontSize: font.small, fontWeight: '700' },
  listItem: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, padding: 14 },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: 14,
  },
  itemTitle: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  itemSub: { color: colors.muted, fontSize: font.caption, marginTop: 2, lineHeight: 17 },
  itemProgress: { marginTop: 10 },
  hero: {
    backgroundColor: colors.hero,
    borderRadius: radius.lg,
    padding: spacing.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation(colors, mode, 2),
  },
  blob: { position: 'absolute', borderRadius: 999 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  pillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  toggle: { width: 52, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', ...elevation(colors, 'light', 1) },
}));

export function toneColors(colors: ReturnType<typeof useTheme>['colors'], tone: Tone) {
  switch (tone) {
    case 'brand':
      return { fg: colors.brand, bg: colors.brandSoft };
    case 'success':
      return { fg: colors.success, bg: colors.successSoft };
    case 'warning':
      return { fg: colors.warning, bg: colors.warningSoft };
    case 'danger':
      return { fg: colors.danger, bg: colors.dangerSoft };
    default:
      return { fg: colors.primary, bg: colors.primarySoft };
  }
}

// ---------- Carte ----------
type CardProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Card({ children, onPress, style, accessibilityLabel }: CardProps) {
  const { styles } = useStyles();
  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={[styles.card, style]}
      >
        {children}
      </PressableScale>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

// ---------- Grande carte mise en avant (bleu du logo + touches d'orange) ----------
export function HeroCard({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { styles, colors } = useStyles();
  const body = (
    <>
      <View style={[styles.blob, { width: 200, height: 200, top: -110, end: -60, backgroundColor: colors.brandSoft }]} />
      <View style={[styles.blob, { width: 120, height: 120, top: -70, end: -20, backgroundColor: colors.brand, opacity: 0.18 }]} />
      <View style={[styles.blob, { width: 14, height: 14, bottom: 22, end: 26, backgroundColor: colors.green }]} />
      {children}
    </>
  );
  if (onPress) {
    return (
      <PressableScale onPress={onPress} scaleTo={0.98} style={[styles.hero, style]}>
        {body}
      </PressableScale>
    );
  }
  return <View style={[styles.hero, style]}>{body}</View>;
}

// ---------- Titre de section ----------
export function SectionTitle({ children }: { children: string }) {
  const { styles } = useStyles();
  return (
    <Text accessibilityRole="header" style={styles.section}>
      {children}
    </Text>
  );
}

// ---------- Étiquette colorée ----------
export function Pill({ label, tone = 'primary', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const { styles, colors } = useStyles();
  const c = toneColors(colors, tone);
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={c.fg} style={{ marginEnd: 4 }} /> : null}
      <Text style={[styles.pillText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

// ---------- Tuile d'icône ----------
export function IconTile({ icon, tone = 'primary', size = 48 }: { icon: IconName; tone?: Tone; size?: number }) {
  const { colors } = useStyles();
  const c = toneColors(colors, tone);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 3,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={size * 0.48} color={c.fg} />
    </View>
  );
}

// ---------- Interrupteur animé ----------
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { styles, colors } = useStyles();
  const { animations } = useTheme();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    if (!animations) {
      x.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(x, { toValue: value ? 1 : 0, useNativeDriver: true, speed: 20, bounciness: 8 }).start();
  }, [value, animations, x]);

  const dir = I18nManager.isRTL ? -1 : 1;
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      style={[styles.toggle, { backgroundColor: value ? colors.success : colors.border }]}
    >
      <Animated.View
        style={[styles.knob, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 22 * dir] }) }] }]}
      />
    </Pressable>
  );
}

// ---------- Barre de progression (animée) ----------
type ProgressProps = {
  value: number; // entre 0 et 1
  height?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function ProgressBar({ value, height = 8, color, style }: ProgressProps) {
  const { colors, animations } = useTheme();
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const width = useRef(new Animated.Value(animations ? 0 : pct)).current;

  useEffect(() => {
    if (!animations) {
      width.setValue(pct);
      return;
    }
    Animated.timing(width, { toValue: pct, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [pct, animations, width]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={[{ height, borderRadius: height / 2, backgroundColor: colors.cardAlt, overflow: 'hidden' }, style]}
    >
      <Animated.View
        style={{
          width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) as unknown as DimensionValue,
          height: '100%',
          backgroundColor: color ?? colors.primary,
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
  const { styles, colors } = useStyles();
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.93}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {icon ? <Ionicons name={icon} size={16} color={selected ? colors.onPrimary : colors.primary} style={styles.chipIcon} /> : null}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </PressableScale>
  );
}

// ---------- Squelette de chargement ----------
type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radiusSize?: number;
  style?: StyleProp<ViewStyle>;
};

export function Skeleton({ width = '100%', height = 16, radiusSize = 8, style }: SkeletonProps) {
  const { colors } = useStyles();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[{ width, height, borderRadius: radiusSize, backgroundColor: colors.cardAlt, opacity }, style]} />;
}

// ---------- Ligne de liste ----------
type ListItemProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  tone?: Tone;
  progress?: number;
  right?: React.ReactNode;
  onPress?: () => void;
  index?: number; // rang dans la liste : sert à faire apparaître les lignes l'une après l'autre
};

export function ListItem({ title, subtitle, icon, tone = 'primary', progress, right, onPress, index = 0 }: ListItemProps) {
  const { styles, colors } = useStyles();
  const chevron: IconName = I18nManager.isRTL ? 'chevron-back' : 'chevron-forward';
  const c = toneColors(colors, tone);
  return (
    <FadeIn delay={Math.min(index, 8) * 55} distance={10}>
      <Card onPress={onPress} style={styles.listItem}>
        {icon ? (
          <View style={[styles.iconTile, { backgroundColor: c.bg }]}>
            <Ionicons name={icon} size={23} color={c.fg} />
          </View>
        ) : null}
        <View style={styles.flex}>
          <Text style={styles.itemTitle} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.itemSub} numberOfLines={3}>
              {subtitle}
            </Text>
          ) : null}
          {progress !== undefined ? <ProgressBar value={progress} height={6} style={styles.itemProgress} /> : null}
        </View>
        {right ?? (onPress ? <Ionicons name={chevron} size={20} color={colors.faint} /> : null)}
      </Card>
    </FadeIn>
  );
}
