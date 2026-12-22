import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { setCrumbSink } from '../db/crumb';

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

// ---------- Journal de démarrage conservé entre deux lancements ----------
const KEY_STEPS = 'mz_boot_steps';
const KEY_OK = 'mz_boot_ok';
const KEY_SHOWN = 'mz_boot_report';
const steps: string[] = [];

function store() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('@react-native-async-storage/async-storage').default as {
      getItem: (k: string) => Promise<string | null>;
      setItem: (k: string, v: string) => Promise<void>;
    };
  } catch {
    return null;
  }
}

let prevRead = false;
function flush() {
  if (prevRead) store()?.setItem(KEY_STEPS, steps.join(' > ')).catch(() => undefined);
}

setCrumbSink((step) => {
  steps.push(step);
  if (steps.length > 14) steps.shift();
  flush();
});

export function CrashBanner() {
  const [report, setReport] = React.useState<string | null>(null);
  React.useEffect(() => {
    const s = store();
    if (!s) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const [prevSteps, ok, shown] = await Promise.all([s.getItem(KEY_STEPS), s.getItem(KEY_OK), s.getItem(KEY_SHOWN)]);
        // le lancement précédent ne s'est pas terminé proprement : on garde ses derniers pas
        if (ok === '0' && prevSteps) {
          await s.setItem(KEY_SHOWN, prevSteps);
          setReport(prevSteps);
        } else if (shown) {
          setReport(shown);
        }
        await s.setItem(KEY_OK, '0');
        prevRead = true;
        flush();
        timer = setTimeout(() => { s.setItem(KEY_OK, '1').catch(() => undefined); }, 12000);
      } catch {
        prevRead = true;
      }
    })();
    return () => { if (timer) clearTimeout(timer); };
  }, []);
  if (!report) return null;
  return (
    <View style={{ position: 'absolute', left: 8, right: 8, top: 40, backgroundColor: '#FFF3DC', borderColor: '#B45309', borderWidth: 1, borderRadius: 10, padding: 10 }}>
      <Text style={{ fontWeight: '700', color: '#7A2E0E' }}>Dernier lancement interrompu. Derniers pas :</Text>
      <Text selectable style={{ color: '#101828', fontSize: 12, marginTop: 4 }}>{report}</Text>
      <Text
        onPress={() => {
          setReport(null);
          store()?.setItem(KEY_SHOWN, '').catch(() => undefined);
        }}
        style={{ color: '#0A4D95', fontWeight: '700', marginTop: 8 }}
      >
        Fermer
      </Text>
    </View>
  );
}
