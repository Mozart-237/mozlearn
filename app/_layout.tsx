import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { AppProvider, useApp } from '../state/AppContext';
import { Screen, StateView } from '../components/ui/Layout';
import { font, spacing } from '../theme/tokens';
import { ThemeProvider, makeStyles } from '../theme/ThemeContext';
import { getSetting } from '../db/settings';
import { loadPinState } from '../features/identity/securityRepository';
import { isUnlocked } from '../features/identity/sessionLock';
import { crumb } from '../db/crumb';
import { useFonts } from 'expo-font';
import { SORA_FILES, applySora } from '../theme/fonts';
import { CrashBanner, CrashView, ErrorBoundary as CrashBoundary, installGlobalCrashHandler, useCrash } from '../components/Crash';

installGlobalCrashHandler();
export const ErrorBoundary = CrashBoundary;

function Gate() {
  const { styles, colors } = useStyles();
  const { ready, error, t, retry, db } = useApp();
  const router = useRouter();

  // Profil protégé par un code PIN : demander le code une fois à l'ouverture de l'application
  React.useEffect(() => {
    if (!ready || !db) return;
    let cancelled = false;
    (async () => {
      try {
        const uid = await getSetting(db, 'current_user_id');
        if (!uid || isUnlocked(uid)) return;
        const pin = await loadPinState(db, uid);
        if (!cancelled && pin.hasPin) setTimeout(() => router.replace('/security/lock'), 0);
      } catch {
        // le verrou est une protection supplémentaire : ne jamais empêcher l'ouverture si la lecture échoue
      }
    })();
    return () => { cancelled = true; };
  }, [ready, db, router]);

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

  crumb('gate:stack');
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}

// Le thème a besoin de la base (pour mémoriser le choix) : il se place donc sous AppProvider
function ThemedGate() {
  const { db } = useApp();
  const [fontsLoaded, fontError] = useFonts(SORA_FILES);
  if (fontsLoaded) applySora();
  if (!fontsLoaded && !fontError) return null; // chargement local très court
  return (
    <ThemeProvider db={db}>
      <Gate />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const crash = useCrash();
  if (crash) return <CrashView message={crash} />;
  return (
    <AppProvider>
      <ThemedGate />
      <CrashBanner />
    </AppProvider>
  );
}

const useStyles = makeStyles((colors) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.muted, fontSize: font.body, marginTop: spacing.lg },
}));
