import React from 'react';
import { Tabs } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { FloatingTabBar } from '../../components/ui/FloatingTabBar';

// 5 onglets (charte « Aurore ») : Accueil, Concours, Réviser, S'entraîner, Profil
export default function TabsLayout() {
  const { t } = useApp();
  return (
    <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" options={{ title: t.tabs.home }} />
      <Tabs.Screen name="contests" options={{ title: t.hubUi.tabContests }} />
      <Tabs.Screen name="revise" options={{ title: t.hubUi.tabRevise }} />
      <Tabs.Screen name="practice" options={{ title: t.tabs.practice }} />
      <Tabs.Screen name="profile" options={{ title: t.hubUi.tabProfile }} />
    </Tabs>
  );
}
