// Point d'entrée de MozLearn.
// Protection de démarrage : si l'application plante au chargement, l'erreur est mémorisée,
// puis affichée au lancement suivant au lieu de fermer l'application sans rien dire.
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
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

// ---------- Mode diagnostic : teste un à un les modules natifs ----------
const TESTS = [
  ['expo-router', () => Object.keys(require('expo-router')).length + ' exports'],
  ['expo-sqlite (ouvrir une base)', async () => {
    const SQLite = require('expo-sqlite');
    const db = await SQLite.openDatabaseAsync('diag.db');
    await db.execAsync('CREATE TABLE IF NOT EXISTS t (a INTEGER)');
    const r = await db.getFirstAsync('SELECT 1 AS x');
    return 'ok ' + JSON.stringify(r);
  }],
  ['expo-secure-store', () => 'ok ' + typeof require('expo-secure-store').getItem],
  ['async-storage', async () => {
    const A = require('@react-native-async-storage/async-storage').default;
    await A.setItem('diag', '1');
    return 'ok ' + (await A.getItem('diag'));
  }],
  ['expo-file-system', () => Object.keys(require('expo-file-system')).slice(0, 6).join(',')],
  ['expo-crypto', () => Object.keys(require('expo-crypto')).slice(0, 4).join(',')],
  ['expo-localization', () => JSON.stringify(require('expo-localization').getLocales()[0] || null).slice(0, 80)],
  ['netinfo', () => 'ok ' + typeof require('@react-native-community/netinfo').default],
  ['react-native-svg', () => 'ok ' + typeof require('react-native-svg').Svg],
  ['expo-image', () => 'ok ' + typeof require('expo-image').Image],
  ['expo-linear-gradient', () => 'ok ' + typeof require('expo-linear-gradient').LinearGradient],
  ['reanimated', () => 'ok ' + typeof require('react-native-reanimated')],
  ['gesture-handler', () => 'ok ' + typeof require('react-native-gesture-handler')],
  ['screens', () => 'ok ' + typeof require('react-native-screens')],
  ['safe-area-context', () => 'ok ' + typeof require('react-native-safe-area-context').SafeAreaProvider],
  ['icônes', () => 'ok ' + typeof require('@expo/vector-icons/Ionicons').default],
  ['base MozLearn (migrations + données)', async () => {
    const { initDatabase } = require('./db/init');
    const db = await initDatabase();
    const r = await db.getFirstAsync('SELECT COUNT(*) AS n FROM exams');
    return 'ok concours=' + (r && r.n);
  }],
  ['traductions', () => {
    const { getMessages } = require('./i18n');
    return 'ok ' + Object.keys(getMessages('fr')).length + ' groupes';
  }],
  ['menu (hub)', () => 'ok ' + require('./features/hub/registry').HUB_ENTRIES.length + ' entrées'],
];


// ---------- Essais d'affichage : monte quelques composants réels pendant 1,5 s ----------
const mount = { set: null, fail: null };
class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { e: null }; }
  static getDerivedStateFromError(e) { return { e }; }
  componentDidCatch(e) { if (mount.fail) mount.fail(e); }
  render() { return this.state.e ? null : this.props.children; }
}
function renderTest(build) {
  return () => new Promise((resolve, reject) => {
    mount.fail = (e) => { if (mount.set) mount.set(null); reject(e); };
    try { mount.set(build()); } catch (e) { reject(e); return; }
    setTimeout(() => { if (mount.set) mount.set(null); resolve('ok'); }, 1500);
  });
}
const h = React.createElement;
const RENDER_TESTS = [
  ['rendu : thème', renderTest(() => h(require('./theme/ThemeContext').ThemeProvider, { db: null }, h(Text, null, 'thème ok')))],
  ['rendu : zone sûre', renderTest(() => h(require('react-native-safe-area-context').SafeAreaProvider, null, h(Text, null, 'zone ok')))],
  ['rendu : application + thème', renderTest(() => {
    const A = require('./state/AppContext');
    const Th = require('./theme/ThemeContext');
    function In() { const { db } = A.useApp(); return h(Th.ThemeProvider, { db }, h(Text, null, 'app ok')); }
    return h(A.AppProvider, null, h(In));
  })],
  ['rendu : interface (écran, bouton, carte)', renderTest(() => {
    const A = require('./state/AppContext');
    const Th = require('./theme/ThemeContext');
    const UI = require('./components/ui');
    function In() {
      const { db } = A.useApp();
      return h(Th.ThemeProvider, { db }, h(UI.Screen, { scroll: false }, h(UI.Card, null, h(Text, null, 'carte')), h(UI.Button, { label: 'Bouton', onPress: () => undefined }), h(UI.ListItem, { title: 'Ligne', icon: 'book-outline' }), h(UI.FadeIn, null, h(Text, null, 'fondu'))));
    }
    return h(require('react-native-safe-area-context').SafeAreaProvider, null, h(A.AppProvider, null, h(In)));
  })],
  ['rendu : logo et pied de page', renderTest(() => {
    const Th = require('./theme/ThemeContext');
    return h(Th.ThemeProvider, { db: null }, h(require('./components/Logo').default, { size: 40 }), h(require('./components/Footer').default));
  })],
];
const MODULE_TESTS = require('./diagModules');
const ALL_TESTS = TESTS.concat(MODULE_TESTS, RENDER_TESTS);
const K_ST = 'mz_d_st';
const K_CUR = 'mz_d_cur';
const K_ERR = 'mz_d_err';

function sget(k) { try { return SecureStore.getItem(k); } catch (e) { return null; } }
function sset(k, v) { try { SecureStore.setItem(k, v); } catch (e) { /* sans importance */ } }

function Diag() {
  const N = ALL_TESTS.length;
  const [st, setSt] = React.useState(() => {
    const raw = sget(K_ST) || '';
    const arr = Array.from({ length: N }, (_, i) => raw[i] || '-');
    const cur = sget(K_CUR);
    if (cur !== null && cur !== '' && arr[Number(cur)] === '-') {
      arr[Number(cur)] = '2'; // plantage pendant ce test
      sset(K_ST, arr.join(''));
    }
    sset(K_CUR, '');
    return arr;
  });
  const [errs, setErrs] = React.useState(() => { try { return JSON.parse(sget(K_ERR) || '{}'); } catch (e) { return {}; } });
  const [current, setCurrent] = React.useState('');
  const [started, setStarted] = React.useState(true);
  const [mounted, setMounted] = React.useState(null);
  mount.set = setMounted;
  const stRef = React.useRef(st);
  const errRef = React.useRef(errs);

  React.useEffect(() => {
    if (!started) return;
    let stop = false;
    (async () => {
      for (let i = 0; i < N && !stop; i += 1) {
        if (stRef.current[i] !== '-') continue;
        setCurrent(ALL_TESTS[i][0]);
        sset(K_CUR, String(i));
        await new Promise((r) => setTimeout(r, 5));
        let ok = true;
        try { await ALL_TESTS[i][1](); } catch (e) { ok = false; errRef.current = { ...errRef.current, [i]: String((e && e.message) || e).slice(0, 70) }; }
        const next = stRef.current.slice();
        next[i] = ok ? '1' : '0';
        stRef.current = next;
        sset(K_ST, next.join(''));
        sset(K_CUR, '');
        if (!ok) sset(K_ERR, JSON.stringify(errRef.current).slice(0, 1800));
        if (i % 6 === 0 || !ok) { setSt(next); setErrs(errRef.current); }
      }
      setSt(stRef.current.slice());
      setErrs(errRef.current);
      setCurrent('');
    })();
    return () => { stop = true; };
  }, [started]);

  const done = st.filter((x) => x !== '-').length;
  const bad = st.map((x, i) => [x, i]).filter(([x]) => x === '0' || x === '2');
  const btn = (label, onPress, key) =>
    React.createElement(Pressable, { key, onPress, style: { backgroundColor: '#0A4D95', padding: 12, borderRadius: 10, marginTop: 8 } },
      React.createElement(Text, { style: { color: '#FFFFFF', fontWeight: '700' } }, label));
  const finished = done >= N;
  return React.createElement(
    View,
    { style: { flex: 1, backgroundColor: '#FFFFFF', padding: 16, paddingTop: 50 } },
    React.createElement(Text, { style: { fontSize: 18, fontWeight: '800', color: '#0A4D95' } }, 'MozLearn : diagnostic'),
    React.createElement(Text, { style: { color: '#344054', marginVertical: 6 } },
      finished ? 'Tests terminés : ' + (st.filter((x) => x === '1').length) + ' réussis, ' + bad.length + ' en échec ou plantage.' : 'Test ' + done + '/' + N + (current ? ' : ' + current : '') + '. Si l’application se ferme, rouvrez-la : le test continue tout seul.'),
    finished ? btn('Lancer l’application complète (au prochain lancement)', () => { sset('mz_mode', 'try'); setCurrent('Mode essai enregistré : fermez puis rouvrez l’application.'); }, 'go') : null,
    finished ? btn('Recommencer les tests', () => { sset(K_ST, ''); sset(K_CUR, ''); sset(K_ERR, ''); stRef.current = Array.from({ length: N }, () => '-'); errRef.current = {}; setSt(stRef.current); setErrs({}); setStarted(false); setTimeout(() => setStarted(true), 50); }, 'redo') : null,
    mounted ? React.createElement(View, { style: { height: 140, borderWidth: 1, borderColor: '#EAECF0', marginTop: 8 } }, React.createElement(Boundary, null, mounted)) : null,
    React.createElement(ScrollView, { style: { marginTop: 10 } },
      ...bad.map(([x, i]) => React.createElement(Text, { key: i, selectable: true, style: { fontSize: 12, color: x === '2' ? '#B42318' : '#7A2E0E', marginBottom: 6 } },
        (x === '2' ? '✘ PLANTAGE : ' : '✘ erreur : ') + ALL_TESTS[i][0] + (errs[i] ? ' — ' + errs[i] : ''))),
      current && finished ? React.createElement(Text, null, current) : null),
  );
}

let mode = null;
try { mode = SecureStore.getItem('mz_mode'); } catch (e) { mode = null; }
const previousFatal = readFatal();

if (previousFatal) {
  try { SecureStore.deleteItemAsync(KEY); } catch (e) { /* sans importance */ }
  registerRootComponent(() => React.createElement(Report, { message: previousFatal }));
} else if (mode === 'app' || mode === 'try') {
  if (mode === 'try') {
    // essai : si l'application plante, le prochain lancement revient au diagnostic ; sinon elle devient le mode normal
    try { SecureStore.setItem('mz_mode', 'diag'); } catch (e) { /* sans importance */ }
    setTimeout(() => { try { SecureStore.setItem('mz_mode', 'app'); } catch (e) { /* sans importance */ } }, 15000);
  }
  install();
  require('expo-router/entry');
} else {
  registerRootComponent(Diag);
}
