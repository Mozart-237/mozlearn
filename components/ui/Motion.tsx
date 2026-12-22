import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ---------- Apparition en fondu + glissement ----------
type FadeInProps = {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
};

export function FadeIn({ children, delay = 0, distance = 14, duration = 380, style }: FadeInProps) {
  const { animations } = useTheme();
  const progress = useRef(new Animated.Value(animations ? 0 : 1)).current;

  useEffect(() => {
    if (!animations) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [animations, delay, duration, progress]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// ---------- Pression : léger rebond ----------
type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

export function PressableScale({ style, scaleTo = 0.96, onPressIn, onPressOut, children, ...rest }: PressableScaleProps) {
  const { animations } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const to = (value: number) => {
    if (!animations) return;
    Animated.spring(scale, { toValue: value, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  };

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ---------- Rebond (bonne réponse) et secousse (mauvaise réponse) ----------
export function Reaction({
  kind,
  children,
  style,
}: {
  kind: 'pop' | 'shake' | null;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { animations } = useTheme();
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!kind || !animations) return;
    value.setValue(0);
    Animated.timing(value, {
      toValue: 1,
      duration: kind === 'pop' ? 420 : 380,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [kind, animations, value]);

  const transform =
    kind === 'pop'
      ? [{ scale: value.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.9, 1.06, 1] }) }]
      : kind === 'shake'
        ? [{ translateX: value.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -8, 8, -6, 4, 0] }) }]
        : [];

  return <Animated.View style={[style, { transform }]}>{children}</Animated.View>;
}

// ---------- Nombre qui défile ----------
export function CountUp({
  value,
  duration = 900,
  style,
  suffix = '',
}: {
  value: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
  suffix?: string;
}) {
  const { animations } = useTheme();
  const anim = useRef(new Animated.Value(animations ? 0 : value)).current;
  const [shown, setShown] = useState(animations ? 0 : value);

  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(Math.round(v)));
    if (!animations) {
      anim.setValue(value);
    } else {
      Animated.timing(anim, { toValue: value, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    }
    return () => anim.removeListener(id);
  }, [value, animations, duration, anim]);

  return (
    <Text style={style}>
      {shown}
      {suffix}
    </Text>
  );
}

// ---------- Confettis (fête une bonne séance) ----------
const PIECES = 22;

export function Confetti({ active }: { active: boolean }) {
  const { animations, colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const palette = useMemo(() => [colors.primary, colors.brand, colors.success, colors.accent, colors.info], [colors]);
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        left: Math.random() * width,
        size: 6 + Math.random() * 7,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 450,
        duration: 1600 + Math.random() * 1200,
        turns: 1 + Math.random() * 3,
        color: palette[i % palette.length],
        round: i % 3 === 0,
        value: new Animated.Value(0),
      })),
    [width, palette],
  );

  useEffect(() => {
    if (!active || !animations) return;
    const runs = pieces.map((p) => {
      p.value.setValue(0);
      return Animated.timing(p.value, {
        toValue: 1,
        duration: p.duration,
        delay: p.delay,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      });
    });
    Animated.parallel(runs).start();
  }, [active, animations, pieces]);

  if (!active || !animations) return null;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height }}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: -20,
            left: p.left,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            borderRadius: p.round ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: p.value.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: p.value.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.75] }) },
              { translateX: p.value.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${360 * p.turns}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
