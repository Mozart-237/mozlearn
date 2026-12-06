import React from 'react';
import {
  I18nManager,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from './Button';
import { FOOTER_TEXT } from '../../constants/brand';
import { MIN_TOUCH, colors, font, radius, spacing } from '../../theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Pied de page (sur TOUS les écrans) ----------
export function AppFooter({ withInset = true }: { withInset?: boolean }) {
  const insets = useSafeAreaInsets();
  const bottom = withInset ? Math.max(insets.bottom, 12) + 6 : 12;
  return (
    <View style={[styles.footer, { paddingBottom: bottom }]}>
      <Text style={styles.footerText}>{FOOTER_TEXT}</Text>
    </View>
  );
}

// ---------- Écran de base : zone sûre + défilement + footer ----------
type ScreenProps = {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  tabs?: boolean; // vrai pour les écrans affichés dans la barre d'onglets
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({
  children,
  scroll = true,
  padded = true,
  tabs = false,
  contentStyle,
}: ScreenProps) {
  const insets = useSafeAreaInsets();

  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[padded && styles.padded, contentStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      {body}
      <AppFooter withInset={!tabs} />
    </View>
  );
}

// ---------- En-tête d'écran ----------
type HeaderProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: React.ReactNode;
};

export function ScreenHeader({ title, subtitle, onBack, backLabel, right }: HeaderProps) {
  const backIcon: IconName = I18nManager.isRTL ? 'chevron-forward' : 'chevron-back';
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          style={styles.backBtn}
        >
          <Ionicons name={backIcon} size={22} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={styles.flex}>
        <Text style={styles.headerTitle} numberOfLines={2} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

// ---------- États : vide, erreur, hors ligne ----------
type StateKind = 'empty' | 'error' | 'offline';

const STATE_ICON: Record<StateKind, IconName> = {
  empty: 'albums-outline',
  error: 'alert-circle-outline',
  offline: 'cloud-offline-outline',
};

type StateProps = {
  kind: StateKind;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function StateView({ kind, title, body, actionLabel, onAction }: StateProps) {
  return (
    <View style={styles.state}>
      <View style={styles.stateIcon}>
        <Ionicons name={STATE_ICON[kind]} size={34} color={colors.primary} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      {body ? <Text style={styles.stateBody}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          style={styles.stateAction}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.bg },
  padded: { padding: spacing.xl, paddingBottom: spacing.xxl },
  footer: {
    paddingTop: 14,
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerText: { fontSize: font.caption, color: colors.muted, letterSpacing: 0.3 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xl },
  backBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: spacing.md,
  },
  headerTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  headerSub: { color: colors.muted, fontSize: font.small, marginTop: 2 },
  state: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  stateTitle: {
    color: colors.text,
    fontSize: font.subtitle,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateBody: {
    color: colors.muted,
    fontSize: font.small,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  stateAction: { marginTop: spacing.lg },
});
