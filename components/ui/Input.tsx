import React, { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { MIN_TOUCH, font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Props = TextInputProps & {
  label?: string;
  error?: string;
  icon?: IconName;
  showLabel?: string;
  hideLabel?: string;
};

const useStyles = makeStyles((colors) => ({
  wrap: { marginBottom: spacing.lg },
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700', marginBottom: spacing.sm },
  field: {
    minHeight: MIN_TOUCH + 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  focused: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  errored: { borderColor: colors.danger },
  icon: { marginEnd: spacing.md },
  input: { flex: 1, color: colors.text, fontSize: font.body, paddingVertical: 12 },
  error: { color: colors.danger, fontSize: font.caption, marginTop: spacing.xs },
}));

export default function Input({
  label,
  error,
  icon,
  showLabel,
  hideLabel,
  secureTextEntry,
  onFocus,
  onBlur,
  style,
  ...rest
}: Props) {
  const { styles, colors } = useStyles();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.field, focused && styles.focused, Boolean(error) && styles.errored]}>
        {icon ? <Ionicons name={icon} size={20} color={focused ? colors.primary : colors.muted} style={styles.icon} /> : null}
        <TextInput
          {...rest}
          secureTextEntry={hidden}
          placeholderTextColor={colors.faint}
          accessibilityLabel={label ?? rest.placeholder}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? showLabel : hideLabel}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}
