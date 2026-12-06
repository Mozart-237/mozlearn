#!/usr/bin/env bash
set -e

echo "== Node =="
node -v
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Installation de Node 22..."
  source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  nvm install 22
  nvm use 22
  nvm alias default 22
fi
node -v

echo "== Dépendances du projet =="
npm install

echo "== Bibliothèques Expo (versions compatibles automatiques) =="
npx expo install expo-router react-native-screens react-native-safe-area-context \
  expo-linking expo-constants expo-status-bar expo-system-ui expo-navigation-bar \
  expo-splash-screen expo-font expo-sqlite expo-file-system expo-secure-store \
  @react-native-async-storage/async-storage @react-native-community/netinfo \
  expo-localization expo-linear-gradient expo-haptics expo-image react-native-svg \
  expo-crypto react-native-reanimated react-native-gesture-handler react-native-worklets \
  react-dom react-native-web @expo/metro-runtime

echo "== TypeScript =="
npx expo install typescript @types/react -- --save-dev

echo "== Vérification =="
npx expo-doctor || true

echo "Terminé. Envoie à Claude le contenu de package.json et le résultat ci-dessus."
