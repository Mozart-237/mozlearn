// Permet aux tests Node de résoudre les imports sans extension (comme le fait Expo)
// et remplace les modules natifs par de faux modules.
const STUBS = {
  'expo-secure-store': './stubs/secure-store.mjs',
  'expo-constants': './stubs/constants.mjs',
};

export async function resolve(specifier, context, next) {
  if (specifier in STUBS) {
    return { url: new URL(STUBS[specifier], import.meta.url).href, shortCircuit: true };
  }
  try {
    return await next(specifier, context);
  } catch (error) {
    if (specifier.startsWith('.') && !/\.[a-z]+$/.test(specifier)) {
      try {
        return await next(`${specifier}.ts`, context);
      } catch {
        return next(`${specifier}/index.ts`, context);
      }
    }
    throw error;
  }
}
