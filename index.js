// Point d'entrée de MozLearn.
// Protection de démarrage : si l'application plante au chargement, l'erreur est mémorisée,
// puis affichée au lancement suivant au lieu de fermer l'application sans rien dire.
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { registerRootComponent } from 'expo';
import * as SecureStore from 'expo-secure-store';

const KEY = 'mz_fatal';

function readFatal() {
  try {
    return SecureStore.getItem(KEY);
  } catch (e) {
    return null;
  }
}

function saveFatal(error) {
  try {
    const msg = String((error && error.message) || error);
    const stack = String((error && error.stack) || '').slice(0, 1200);
    SecureStore.setItem(KEY, `${msg}\n\n${stack}`.slice(0, 1800));
  } catch (e) {
    // sans importance
  }
}

function install() {
  try {
    const eu = global.ErrorUtils;
    if (!eu || !eu.setGlobalHandler) return;
    const previous = eu.getGlobalHandler ? eu.getGlobalHandler() : null;
    eu.setGlobalHandler((error, isFatal) => {
      saveFatal(error);
      if (previous) previous(error, isFatal);
    });
  } catch (e) {
    // sans importance
  }
}

function Report({ message }) {
  return React.createElement(
    View,
    { style: { flex: 1, backgroundColor: '#FFFFFF', padding: 20, paddingTop: 60 } },
    React.createElement(Text, { style: { fontSize: 18, fontWeight: '700', color: '#B42318', marginBottom: 8 } }, 'MozLearn : erreur au démarrage'),
    React.createElement(Text, { style: { color: '#344054', marginBottom: 10 } }, 'Envoyez une capture de cet écran. Fermez puis rouvrez l’application pour réessayer.'),
    React.createElement(ScrollView, null, React.createElement(Text, { selectable: true, style: { fontSize: 12, color: '#101828' } }, message)),
  );
}

const previousFatal = readFatal();
if (previousFatal) {
  // on efface le rapport : la prochaine ouverture retente un démarrage normal
  try {
    SecureStore.deleteItemAsync(KEY);
  } catch (e) {
    // sans importance
  }
  registerRootComponent(() => React.createElement(Report, { message: previousFatal }));
} else {
  install();
  require('expo-router/entry');
}
