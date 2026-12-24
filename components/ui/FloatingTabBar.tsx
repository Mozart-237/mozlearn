import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { elevation, spacing } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<string, [IconName, IconName]> = {
  home: ['home', 'home-outline'],
  contests: ['ribbon', 'ribbon-outline'],
  revise: ['book', 'book-outline'],
  practice: ['create', 'create-outline'],
  profile: ['person-circle', 'person-circle-outline'],
};

const useStyles = makeStyles((colors, mode) => ({
  wrap: { position: 'absolute', start: 0, end: 0, bottom: 0, paddingHorizontal: spacing.lg },
  bar: {
    flexDirection: 'row',
    backgroundColor: mode === 'dark' ? 'rgba(20,28,40,0.9)' : 'rgba(255,255,255,0.88)',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.border,
    height: 68,
    ...elevation(colors, mode, 3),
  },
  bubble: { position: 'absolute', top: 8, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56 },
  label: { fontSize: 11, fontWeight: '800', marginTop: 2 },
}));

/** Barre d'onglets flottante : fond blanc opaque (léger sur appareil d'entrée de gamme), bulle bleue qui glisse. */
export function FloatingTabBar({ state, descriptors, navigation }: any) {
  const { styles, colors, mode } = useStyles();
  const { animations } = useTheme();
  const insets = useSafeAreaInsets();
  const [barW, setBarW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const count = state.routes.length;
  const itemW = barW > 0 ? barW / count : 0;

  useEffect(() => {
    if (itemW <= 0) return;
    const target = state.index * itemW + 6;
    if (animations) {
      Animated.spring(x, { toValue: target, useNativeDriver: true, friction: 8, tension: 140 }).start();
    } else {
      x.setValue(target);
    }
  }, [state.index, itemW, animations, x]);

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
        <LinearGradient pointerEvents="none" colors={mode === 'dark' ? ['rgba(45,58,76,0.55)', 'rgba(20,28,40,0.0)'] : ['rgba(255,255,255,0.95)', 'rgba(234,240,248,0.55)']} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 32 }} />
        {itemW > 0 ? <Animated.View style={[styles.bubble, { width: itemW - 12, transform: [{ translateX: x }] }]} /> : null}
        {state.routes.map((route: any, index: number) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label = (options.title as string) ?? route.name;
          const icons = ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
          const color = focused ? colors.primary : colors.faint;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              if (animations) Haptics.selectionAsync().catch(() => undefined);
              navigation.navigate(route.name, route.params);
            }
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              style={styles.item}
            >
              <Ionicons name={focused ? icons[0] : icons[1]} size={24} color={color} />
              <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
