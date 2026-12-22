import React from 'react';
import { ActivityIndicator, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PressableScale } from './Motion';
import { MIN_TOUCH, elevation, font, radius } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'brand';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

const useStyles = makeStyles((colors, mode) => ({
  base: {
    minHeight: MIN_TOUCH + 4,
    paddingHorizontal: 22,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raised: elevation(colors, mode, 2),
  full: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { marginEnd: 8 },
  label: { fontSize: font.body, fontWeight: '800', letterSpacing: 0.2 },
  inactive: { opacity: 0.45 },
}));

export default function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
}: Props) {
  const { styles, colors } = useStyles();
  const palette: Record<Variant, { bg: string; fg: string; border: string; raised: boolean }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary, raised: true },
    brand: { bg: colors.brand, fg: '#2B1300', border: colors.brand, raised: true },
    secondary: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft, raised: false },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent', raised: false },
    danger: { bg: colors.danger, fg: '#FFFFFF', border: colors.danger, raised: true },
  };
  const v = palette[variant];
  const inactive = disabled || loading;

  return (
    <PressableScale
      onPress={inactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[
        styles.base,
        { backgroundColor: v.bg, borderColor: v.border },
        v.raised && !inactive ? styles.raised : null,
        fullWidth ? styles.full : null,
        inactive ? styles.inactive : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Ionicons name={icon} size={20} color={v.fg} style={styles.icon} /> : null}
          <Text style={[styles.label, { color: v.fg }]}>{label}</Text>
        </View>
      )}
    </PressableScale>
  );
}
