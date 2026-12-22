import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, SectionTitle, Toggle } from '../../components/ui/Display';
import { FadeIn, PressableScale } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import { elevation, font, radius, spacing } from '../../theme/tokens';
import { darkColors, lightColors, type Palette } from '../../theme/tokens';
import { makeStyles, useTheme, type ThemePreference } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const useStyles = makeStyles((colors, mode) => ({
  options: { gap: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    ...elevation(colors, mode, 1),
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  swatch: {
    width: 56,
    height: 56,
    borderRadius: 16,
    overflow: 'hidden',
    marginEnd: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionText: { flex: 1 },
  optionTitle: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  optionHint: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  motionRow: { flexDirection: 'row', alignItems: 'center' },
  motionText: { flex: 1, marginEnd: spacing.lg },
  preview: { marginTop: spacing.sm },
  previewTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '800' },
  previewBody: { color: colors.muted, fontSize: font.small, marginTop: 4, marginBottom: spacing.lg, lineHeight: 20 },
  previewBar: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  dot: { width: 12, height: 12, borderRadius: 6, marginEnd: 8 },
}));

// Petite vignette qui montre le thème : moitié fond, moitié carte, avec le bleu et l'orange du logo
function Swatch({ palette, split }: { palette: Palette; split?: Palette }) {
  const half = (p: Palette, flex: number) => (
    <View style={{ flex, backgroundColor: p.bg, padding: 8, justifyContent: 'flex-end' }}>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: p.primary, marginBottom: 5 }} />
      <View style={{ height: 6, width: '60%', borderRadius: 3, backgroundColor: p.brand }} />
    </View>
  );
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {half(palette, 1)}
      {split ? half(split, 1) : null}
    </View>
  );
}

export default function AppearanceScreen() {
  const { styles, colors } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { preference, setPreference, animations, setAnimations } = useTheme();

  const options: { id: ThemePreference; title: string; hint: string; icon: IconName }[] = [
    { id: 'system', title: t.appearance.system, hint: t.appearance.systemHint, icon: 'phone-portrait-outline' },
    { id: 'light', title: t.appearance.light, hint: t.appearance.lightHint, icon: 'sunny-outline' },
    { id: 'dark', title: t.appearance.dark, hint: t.appearance.darkHint, icon: 'moon-outline' },
  ];

  return (
    <Screen>
      <ScreenHeader
        title={t.appearance.title}
        subtitle={t.appearance.intro}
        onBack={() => router.back()}
        backLabel={t.common.back}
      />

      <SectionTitle>{t.appearance.theme}</SectionTitle>
      <View style={styles.options}>
        {options.map((o, i) => {
          const on = preference === o.id;
          return (
            <FadeIn key={o.id} delay={i * 70}>
              <PressableScale
                onPress={() => setPreference(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[styles.option, on && styles.optionOn]}
              >
                <View style={styles.swatch}>
                  {o.id === 'system' ? (
                    <Swatch palette={lightColors} split={darkColors} />
                  ) : (
                    <Swatch palette={o.id === 'dark' ? darkColors : lightColors} />
                  )}
                </View>
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>{o.title}</Text>
                  <Text style={styles.optionHint}>{o.hint}</Text>
                </View>
                <Ionicons
                  name={on ? 'checkmark-circle' : 'ellipse-outline'}
                  size={26}
                  color={on ? colors.primary : colors.faint}
                />
              </PressableScale>
            </FadeIn>
          );
        })}
      </View>

      <SectionTitle>{t.appearance.motion}</SectionTitle>
      <Card>
        <View style={styles.motionRow}>
          <View style={styles.motionText}>
            <Text style={styles.optionTitle}>{t.appearance.animations}</Text>
            <Text style={styles.optionHint}>{t.appearance.animationsHint}</Text>
          </View>
          <Toggle value={animations} onChange={setAnimations} label={t.appearance.animations} />
        </View>
      </Card>

      <SectionTitle>{t.appearance.preview}</SectionTitle>
      <Card style={styles.preview}>
        <View style={styles.previewBar}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <View style={[styles.dot, { backgroundColor: colors.brand }]} />
          <View style={[styles.dot, { backgroundColor: colors.success }]} />
        </View>
        <Text style={styles.previewTitle}>{t.appearance.previewTitle}</Text>
        <Text style={styles.previewBody}>{t.appearance.previewBody}</Text>
        <Button label={t.appearance.previewButton} icon="arrow-forward" fullWidth />
      </Card>
    </Screen>
  );
}
