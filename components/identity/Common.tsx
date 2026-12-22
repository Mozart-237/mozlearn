// Petits éléments d'interface partagés par les écrans du lot a1.
import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle, Path } from 'react-native-svg';
import { Skeleton, toneColors, type Tone } from '../ui/Display';
import { font, radius, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';
import { findAvatar, initialsOf } from '../../features/identity/avatars';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const useStyles = makeStyles((colors) => ({
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg },
  bannerText: { flex: 1, color: colors.text, fontSize: font.small, lineHeight: 20, marginStart: spacing.md },
  note: { flexDirection: 'row', alignItems: 'flex-start', padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg },
  noteText: { flex: 1, fontSize: font.small, lineHeight: 20, marginStart: spacing.md, color: colors.text },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { fontWeight: '900' },
  intro: { color: colors.muted, fontSize: font.body, lineHeight: 22, marginBottom: spacing.lg },
}));

// Bandeau « simulation » : toute connexion externe fabriquée localement doit être annoncée comme telle.
export function SimBanner({ text }: { text: string }) {
  const { styles, colors } = useStyles();
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Ionicons name="flask-outline" size={22} color={colors.warning} />
      <Text style={styles.bannerText}>{text}</Text>
    </View>
  );
}

export function Note({ text, tone = 'primary', icon = 'information-circle-outline' }: { text: string; tone?: Tone; icon?: IconName }) {
  const { styles, colors } = useStyles();
  const c = toneColors(colors, tone);
  return (
    <View style={[styles.note, { backgroundColor: c.bg }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Ionicons name={icon} size={22} color={c.fg} />
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

export function Intro({ text }: { text: string }) {
  const { styles } = useStyles();
  return <Text style={styles.intro}>{text}</Text>;
}

export function LoadingBlock() {
  return (
    <View accessibilityLabel="loading">
      <Skeleton height={72} radiusSize={20} style={{ marginBottom: spacing.md }} />
      <Skeleton height={72} radiusSize={20} style={{ marginBottom: spacing.md }} />
      <Skeleton height={72} radiusSize={20} />
    </View>
  );
}

export function Avatar({ avatarId, name, size = 56 }: { avatarId: string | null; name: string; size?: number }) {
  const { styles, colors } = useStyles();
  const def = findAvatar(avatarId);
  const tone = def ? toneColors(colors, def.tone) : toneColors(colors, 'primary');
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.bg };
  if (def?.kind === 'emoji') {
    return <View style={[styles.avatar, box]}><Text style={{ fontSize: size * 0.5 }}>{def.emoji}</Text></View>;
  }
  if (def?.kind === 'shape') {
    const s = size;
    return (
      <View style={[styles.avatar, box]}>
        <Svg width={s} height={s} viewBox="0 0 48 48">
          {def.shape === 'rings' ? (<><Circle cx="24" cy="24" r="16" stroke={tone.fg} strokeWidth="3" fill="none" /><Circle cx="24" cy="24" r="7" fill={tone.fg} /></>) : null}
          {def.shape === 'peaks' ? <Path d="M6 36 L18 16 L26 28 L32 20 L42 36 Z" fill={tone.fg} /> : null}
          {def.shape === 'dots' ? (<><Circle cx="16" cy="16" r="5" fill={tone.fg} /><Circle cx="32" cy="18" r="5" fill={tone.fg} /><Circle cx="24" cy="32" r="5" fill={tone.fg} /></>) : null}
          {def.shape === 'wave' ? <Path d="M6 28 Q15 14 24 28 T42 28" stroke={tone.fg} strokeWidth="4" fill="none" strokeLinecap="round" /> : null}
        </Svg>
      </View>
    );
  }
  return (
    <View style={[styles.avatar, box]}>
      <Text style={[styles.initials, { fontSize: size * 0.36, color: tone.fg }]}>{initialsOf(name)}</Text>
    </View>
  );
}
