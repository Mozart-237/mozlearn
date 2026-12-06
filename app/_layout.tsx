import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { AppProvider, useApp } from '../state/AppContext';
import { Screen, StateView } from '../components/ui/Layout';
import { colors, font, spacing } from '../theme/tokens';

function Gate() {
  const { ready, error, t, retry } = useApp();

  if (error) {
    return (
      <Screen scroll={false}>
        <StateView
          kind="error"
          title={t.flow.startupError}
          body={error}
          actionLabel={t.common.retry}
          onAction={retry}
        />
      </Screen>
    );
  }

  if (!ready) {
    return (
      <Screen scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.text}>{t.flow.loadingApp}</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <Gate />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.muted, fontSize: font.body, marginTop: spacing.lg },
});
