import { StyleSheet, Text, TextInput } from 'react-native';

/** Police Sora (charte Aurore). Les fichiers sont dans assets/fonts. */
export const SORA_FILES = {
  'Sora-Regular': require('../assets/fonts/Sora-Regular.ttf'),
  'Sora-Medium': require('../assets/fonts/Sora-Medium.ttf'),
  'Sora-SemiBold': require('../assets/fonts/Sora-SemiBold.ttf'),
  'Sora-Bold': require('../assets/fonts/Sora-Bold.ttf'),
  'Sora-ExtraBold': require('../assets/fonts/Sora-ExtraBold.ttf'),
};

function familyFor(weight: unknown): string {
  const w = weight === 'bold' ? 700 : weight === 'normal' || weight == null ? 400 : parseInt(String(weight), 10) || 400;
  if (w >= 800) return 'Sora-ExtraBold';
  if (w >= 700) return 'Sora-Bold';
  if (w >= 600) return 'Sora-SemiBold';
  if (w >= 500) return 'Sora-Medium';
  return 'Sora-Regular';
}

let patched = false;

/** Applique Sora à tous les textes, selon l'épaisseur demandée. Sans effet si le patch est impossible. */
export function applySora(): void {
  if (patched) return;
  patched = true;
  for (const Comp of [Text, TextInput] as any[]) {
    try {
      const orig = Comp.render;
      if (typeof orig !== 'function') continue;
      Comp.render = function patchedRender(props: any, ref: any) {
        const flat = StyleSheet.flatten(props?.style) || {};
        if (flat.fontFamily) return orig.call(this, props, ref);
        const { fontWeight, ...rest } = flat as any;
        return orig.call(this, { ...props, style: { ...rest, fontFamily: familyFor(fontWeight) } }, ref);
      };
    } catch {
      // police système conservée
    }
  }
}
