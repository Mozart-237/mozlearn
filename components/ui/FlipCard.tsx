import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { radius } from '../../theme/tokens';

type Props = { flipped: boolean; onPress?: () => void; front: React.ReactNode; back: React.ReactNode; minHeight?: number; label?: string };

/** Carte à retournement 3D (E25/E35). Sans animations : simple bascule. */
export default function FlipCard({ flipped, onPress, front, back, minHeight = 220, label }: Props) {
  const { colors, animations } = useTheme();
  const v = useRef(new Animated.Value(flipped ? 1 : 0)).current;
  useEffect(() => {
    if (!animations) {
      v.setValue(flipped ? 1 : 0);
      return;
    }
    Animated.timing(v, { toValue: flipped ? 1 : 0, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [flipped, animations, v]);
  const rotF = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const rotB = v.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const face = { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 20, backfaceVisibility: 'hidden' as const, minHeight };
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} disabled={!onPress}>
      <View style={{ minHeight }}>
        <Animated.View style={[face, { transform: [{ perspective: 1000 }, { rotateY: rotF }], opacity: flipped && !animations ? 0 : 1 }]} pointerEvents={flipped ? 'none' : 'auto'}>
          {front}
        </Animated.View>
        <Animated.View style={[face, StyleSheet.absoluteFillObject, { transform: [{ perspective: 1000 }, { rotateY: rotB }], opacity: !flipped && !animations ? 0 : 1 }]} pointerEvents={flipped ? 'auto' : 'none'}>
          {back}
        </Animated.View>
      </View>
    </Pressable>
  );
}
