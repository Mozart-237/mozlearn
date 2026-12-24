import React from 'react';
import { View } from 'react-native';
import { Stack, useSegments } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';
import { AnimatedSun } from '../../components/brand/AnimatedSun';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const STEPS = ['welcome', 'country', 'exam', 'goal', 'diagnostic', 'plan-ready'];

export default function OnboardingLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const segs = useSegments() as string[];
  const last = segs[segs.length - 1] ?? 'welcome';
  const idx = Math.max(0, STEPS.indexOf(last));
  const showSun = idx > 0; // l'accueil a déjà son grand soleil
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
      {showSun ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 6, right: 16 }}>
          <AnimatedSun size={64} half target={Math.round((idx / (STEPS.length - 1)) * 7)} rays={7} stepMs={60} delayMs={0} />
        </View>
      ) : null}
    </View>
  );
}
