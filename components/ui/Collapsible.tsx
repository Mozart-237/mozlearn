import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { makeStyles } from '../../theme/ThemeContext';
import { radius } from '../../theme/tokens';

type Props = { title: string; icon?: React.ComponentProps<typeof Ionicons>['name']; defaultOpen?: boolean; children: React.ReactNode };

/** Carte dépliable (résultats E32 : forces, erreurs, temps). */
export default function Collapsible({ title, icon = 'sparkles-outline', defaultOpen = false, children }: Props) {
  const { styles, colors } = useStyles();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={styles.card}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title} style={styles.head}>
        <Ionicons name={icon} size={20} color={colors.primary} />
        <Text style={styles.title}>{title}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, marginTop: 12, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, minHeight: 56 },
  title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  body: { paddingHorizontal: 16, paddingBottom: 16 },
}));
