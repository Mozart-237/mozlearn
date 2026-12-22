import React from 'react';
import { ScrollView, Text, View } from 'react-native';

// Écran de secours : affiche l'erreur au lieu de fermer l'application (utile pour diagnostiquer un plantage).
let lastGlobalError: string | null = null;
const listeners = new Set<(m: string | null) => void>();

export function reportCrash(message: string) {
  lastGlobalError = message;
  listeners.forEach((l) => l(message));
}

export function installGlobalCrashHandler() {
  try {
    const g = globalThis as unknown as { ErrorUtils?: { setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } };
    g.ErrorUtils?.setGlobalHandler((e) => {
      const err = e as { message?: string; stack?: string };
      reportCrash(`${err?.message ?? String(e)}\n\n${(err?.stack ?? '').slice(0, 1500)}`);
    });
  } catch {
    // ne jamais empêcher le démarrage
  }
}

export function useCrash(): string | null {
  const [msg, setMsg] = React.useState<string | null>(lastGlobalError);
  React.useEffect(() => {
    listeners.add(setMsg);
    return () => { listeners.delete(setMsg); };
  }, []);
  return msg;
}

export function CrashView({ message }: { message: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF', padding: 20, paddingTop: 60 }}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: '#B42318', marginBottom: 10 }}>Erreur MozLearn</Text>
      <Text style={{ color: '#344054', marginBottom: 10 }}>Envoyez une capture de cet écran au développeur.</Text>
      <ScrollView>
        <Text selectable style={{ color: '#101828', fontSize: 12 }}>{message}</Text>
      </ScrollView>
    </View>
  );
}

// Utilisé par expo-router quand un écran plante au rendu
export function ErrorBoundary({ error }: { error: Error }) {
  return <CrashView message={`${error?.message ?? String(error)}\n\n${(error?.stack ?? '').slice(0, 1500)}`} />;
}
