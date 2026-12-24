import React, { useRef } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useTheme, makeStyles } from '../../theme/ThemeContext';
import { radius } from '../../theme/tokens';
import { AnimatedSun } from '../brand/AnimatedSun';

type Props = { value: string; onChange: (v: string) => void; length: number; success?: boolean; label?: string };

/** Cellules du code (E03). Quand le code est validé, les cellules laissent place au soleil vert. */
export default function OtpCells({ value, onChange, length, success = false, label }: Props) {
  const { styles, colors } = useStyles();
  const ref = useRef<TextInput>(null);
  if (success) {
    return (
      <View style={styles.center}>
        <AnimatedSun size={120} target={7} color={colors.green} />
      </View>
    );
  }
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel={label} accessibilityRole="none">
      <View style={styles.row}>
        {Array.from({ length }, (_, i) => {
          const ch = value[i];
          const active = i === Math.min(value.length, length - 1);
          return (
            <View key={i} style={[styles.cell, active && styles.cellActive, !!ch && styles.cellFilled]}>
              <Text style={styles.digit}>{ch ?? ''}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        maxLength={length}
        autoFocus
        style={styles.hidden}
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        accessibilityLabel={label}
      />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
  cell: { flex: 1, marginHorizontal: 4, height: 56, maxWidth: 52, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  cellActive: { borderColor: colors.primary },
  cellFilled: { backgroundColor: colors.primarySoft },
  digit: { color: colors.primary, fontSize: 24, fontWeight: '800' },
  hidden: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  center: { alignItems: 'center', marginVertical: 16 },
}));
