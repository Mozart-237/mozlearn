import React, { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { elevation } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const useStyles = makeStyles((colors) => ({
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
}));

// Icône d'onglet : une pastille colorée apparaît derrière l'icône active, avec un petit rebond
function TabIcon({ active, inactive, focused, color }: { active: IconName; inactive: IconName; focused: boolean; color: string }) {
  const { styles, colors } = useStyles();
  const { animations } = useTheme();
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    if (!animations) {
      progress.setValue(focused ? 1 : 0);
      return;
    }
    Animated.spring(progress, { toValue: focused ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 12 }).start();
  }, [focused, animations, progress]);

  return (
    <View style={styles.pill}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 52,
          height: 30,
          borderRadius: 15,
          backgroundColor: colors.primarySoft,
          opacity: progress,
          transform: [{ scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      />
      <Animated.View style={{ transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }] }}>
        <Ionicons name={focused ? active : inactive} size={22} color={color} />
      </Animated.View>
    </View>
  );
}

function tabIcon(active: IconName, inactive: IconName) {
  return function Icon({ color, focused }: { color: string; size: number; focused: boolean }) {
    return <TabIcon active={active} inactive={inactive} focused={focused} color={color} />;
  };
}

export default function TabsLayout() {
  const { t } = useApp();
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62 + (Platform.OS === 'ios' ? insets.bottom : 0),
          paddingTop: 6,
          ...elevation(colors, mode, 2),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
      }}
    >
      <Tabs.Screen name="home" options={{ title: t.tabs.home, tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen name="learn" options={{ title: t.tabs.learn, tabBarIcon: tabIcon('library', 'library-outline') }} />
      <Tabs.Screen name="practice" options={{ title: t.tabs.practice, tabBarIcon: tabIcon('create', 'create-outline') }} />
      <Tabs.Screen
        name="progress"
        options={{ title: t.tabs.progress, tabBarIcon: tabIcon('stats-chart', 'stats-chart-outline') }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t.tabs.more,
          tabBarIcon: tabIcon('ellipsis-horizontal-circle', 'ellipsis-horizontal-circle-outline'),
        }}
      />
    </Tabs>
  );
}
