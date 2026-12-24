import React from 'react';
import {
  I18nManager,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from './Button';
import { FadeIn, PressableScale } from './Motion';
import { FOOTER_TEXT } from '../../constants/brand';
import { MIN_TOUCH, elevation, font, radius, spacing } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const useStyles = makeStyles((colors, mode) => ({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.bg },
  padded: { padding: spacing.xl, paddingBottom: spacing.xxl },
  blob: { position: 'absolute', borderRadius: 999 },
  footer: {
    paddingTop: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerText: { fontSize: font.caption, color: colors.muted, letterSpacing: 0.3 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xl },
  backBtn: {
    width: MIN_TOUCH - 4,
    height: MIN_TOUCH - 4,
    borderRadius: (MIN_TOUCH - 4) / 2,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: spacing.md,
    ...elevation(colors, mode, 1),
  },
  headerTitle: { color: colors.text, fontSize: font.title + 2, fontWeight: '900', letterSpacing: -0.3 },
  headerSub: { color: colors.muted, fontSize: font.small, marginTop: 2 },
  themeBtn: {
    width: MIN_TOUCH - 4,
    height: MIN_TOUCH - 4,
    borderRadius: (MIN_TOUCH - 4) / 2,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation(colors, mode, 1),
  },
  state: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  stateIcon: {
    width: 84,
    height: 84,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    borderWidth: 2,
    borderColor: colors.brandSoft,
  },
  stateTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '800', textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: font.small, textAlign: 'center', marginTop: spacing.sm, lineHeight: 20 },
  stateAction: { marginTop: spacing.lg },
}));

// ---------- Bouton clair / sombre ----------
export function ThemeToggle() {
  const { styles, colors } = useStyles();
  const { mode, toggle } = useTheme();
  return (
    <PressableScale
      onPress={toggle}
      scaleTo={0.88}
      accessibilityRole="button"
      accessibilityLabel={mode === 'dark' ? 'Mode clair' : 'Mode sombre'}
      style={styles.themeBtn}
    >
      <Ionicons name={mode === 'dark' ? 'sunny' : 'moon'} size={20} color={mode === 'dark' ? colors.brand : colors.primary} />
    </PressableScale>
  );
}

// ---------- Pied de page (uniquement sur l'accueil de présentation, « Plus » et « À propos ») ----------
export function AppFooter({ withInset = true }: { withInset?: boolean }) {
  const { styles } = useStyles();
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
  /** ligne orange de progression de lecture en haut de l'écran */
  readingLine?: boolean;
  /** position de défilement (px), pour les en-têtes qui se réduisent */
  onScrollY?: (y: number) => void;
  /** élément posé au-dessus du contenu (ex. pastille) */
  overlay?: React.ReactNode;
};

export function Screen({ children, scroll = true, padded = true, tabs = false, contentStyle, readingLine = false, onScrollY, overlay }: ScreenProps) {
  const { styles, colors, mode } = useStyles();
  const insets = useSafeAreaInsets();
  const [read, setRead] = React.useState(0);
  const onScroll = readingLine || onScrollY
    ? (e: any) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        onScrollY?.(contentOffset.y);
        if (readingLine) {
          const max = Math.max(1, contentSize.height - layoutMeasurement.height);
          const v = Math.round(Math.min(1, Math.max(0, contentOffset.y / max)) * 100) / 100;
          setRead((old) => (old === v ? old : v));
        }
      }
    : undefined;

  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[padded && styles.padded, tabs && { paddingBottom: 120 }, contentStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={32}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, tabs && { paddingBottom: 100 }, contentStyle]}>{children}</View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: tabs ? 0 : insets.bottom }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />
      <View pointerEvents="none" style={[styles.blob, { width: 260, height: 260, top: -120, end: -90, backgroundColor: colors.primarySoft }]} />
      <View pointerEvents="none" style={[styles.blob, { width: 120, height: 120, top: 70, start: -70, backgroundColor: colors.brandSoft }]} />
      {body}
      {readingLine ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: insets.top, left: 0, right: 0, height: 3, backgroundColor: 'transparent' }}>
          <View style={{ height: 3, width: `${read * 100}%`, backgroundColor: colors.brand }} />
        </View>
      ) : null}
      {overlay}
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
  const { styles, colors } = useStyles();
  const backIcon: IconName = I18nManager.isRTL ? 'chevron-forward' : 'chevron-back';
  return (
    <FadeIn distance={8} duration={300}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={backLabel} style={styles.backBtn}>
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
    </FadeIn>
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
  const { styles, colors } = useStyles();
  return (
    <FadeIn>
      <View style={styles.state}>
        <View style={styles.stateIcon}>
          <Ionicons name={STATE_ICON[kind]} size={38} color={kind === 'error' ? colors.danger : colors.primary} />
        </View>
        <Text style={styles.stateTitle}>{title}</Text>
        {body ? <Text style={styles.stateBody}>{body}</Text> : null}
        {actionLabel && onAction ? (
          <Button label={actionLabel} onPress={onAction} variant="secondary" style={styles.stateAction} />
        ) : null}
      </View>
    </FadeIn>
  );
}
