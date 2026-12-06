import React, { useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, Pressable, Animated, StatusBar, StyleSheet,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Footer from './components/Footer';
import Logo from './components/Logo';
import { colors, radius } from './theme';

const STATS = [
  { icon: 'flame', tint: colors.accent, value: '12 j', label: 'Série' },
  { icon: 'analytics', tint: colors.primary, value: '78 %', label: 'Score moyen' },
  { icon: 'time', tint: '#818CF8', value: '2 h 30', label: 'Cette semaine' },
];

const SUBJECTS = [
  { name: 'Culture générale', icon: 'globe-outline' },
  { name: 'Mathématiques', icon: 'calculator-outline' },
  { name: 'Logique', icon: 'bulb-outline' },
  { name: 'Français', icon: 'book-outline' },
  { name: 'Droit', icon: 'scale-outline' },
  { name: 'Économie', icon: 'cash-outline' },
  { name: 'Anglais', icon: 'language-outline' },
];

const COURSES = [
  { title: 'Droit administratif', sub: 'Chapitre 4 · QCM', icon: 'document-text-outline', progress: 0.65 },
  { title: 'Culture générale', sub: 'Actualités africaines', icon: 'newspaper-outline', progress: 0.4 },
  { title: 'Raisonnement logique', sub: 'Séries et suites', icon: 'extension-puzzle-outline', progress: 0.8 },
];

function FadeIn({ delay = 0, children }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1, duration: 500, delay, useNativeDriver: true,
    }).start();
  }, [anim, delay]);
  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [{
          translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }),
        }],
      }}
    >
      {children}
    </Animated.View>
  );
}

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={[styles.blob, styles.blobA]} />
      <View style={[styles.blob, styles.blobB]} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <FadeIn>
          <View style={styles.header}>
            <Logo size={40} />
            <Pressable style={styles.iconBtn}>
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
            </Pressable>
          </View>
          <Text style={styles.hello}>Bienvenue</Text>
          <Text style={styles.headline}>Prêt pour ton concours ?</Text>
        </FadeIn>

        <FadeIn delay={100}>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <Text style={styles.heroTag}>PROCHAIN CONCOURS · EXEMPLE</Text>
              <View style={styles.heroIcon}>
                <Ionicons name="trophy" size={20} color={colors.accent} />
              </View>
            </View>
            <Text style={styles.heroTitle}>Fonction publique</Text>
            <Text style={styles.heroSub}>Plus que 87 jours</Text>
            <View style={styles.track}><View style={[styles.fill, { width: '62%' }]} /></View>
            <Text style={styles.heroPct}>62 % du programme couvert</Text>
          </View>
        </FadeIn>

        <FadeIn delay={200}>
          <View style={styles.statsRow}>
            {STATS.map((s) => (
              <View key={s.label} style={styles.stat}>
                <Ionicons name={s.icon} size={22} color={s.tint} />
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </FadeIn>

        <FadeIn delay={300}>
          <Text style={styles.section}>Matières</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {SUBJECTS.map((s) => (
              <Pressable key={s.name} style={styles.chip}>
                <Ionicons name={s.icon} size={16} color={colors.primary} />
                <Text style={styles.chipText}>{s.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </FadeIn>

        <FadeIn delay={400}>
          <Text style={styles.section}>Continuer</Text>
          {COURSES.map((c) => (
            <Pressable key={c.title} style={styles.course}>
              <View style={styles.courseIcon}>
                <Ionicons name={c.icon} size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.courseTitle}>{c.title}</Text>
                <Text style={styles.courseSub}>{c.sub}</Text>
                <View style={styles.trackSm}>
                  <View style={[styles.fill, { width: `${c.progress * 100}%` }]} />
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
          ))}
        </FadeIn>
      </ScrollView>

      <Footer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  blob: { position: 'absolute', borderRadius: 999 },
  blobA: { width: 320, height: 320, top: -120, right: -100, backgroundColor: colors.primaryDark, opacity: 0.35 },
  blobB: { width: 260, height: 260, bottom: 120, left: -120, backgroundColor: '#4F46E5', opacity: 0.22 },
  scroll: { paddingTop: (StatusBar.currentHeight || 24) + 16, paddingHorizontal: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  hello: { color: colors.muted, fontSize: 14 },
  headline: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2, marginBottom: 20 },
  hero: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, borderWidth: 1, borderColor: colors.border },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroTag: { color: colors.primary, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  heroIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 10 },
  heroSub: { color: colors.accent, fontSize: 15, fontWeight: '600', marginTop: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.cardAlt, marginTop: 18, overflow: 'hidden' },
  trackSm: { height: 6, borderRadius: 3, backgroundColor: colors.cardAlt, marginTop: 10, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
  heroPct: { color: colors.muted, fontSize: 12, marginTop: 8 },
  statsRow: { flexDirection: 'row', marginTop: 14 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginHorizontal: 4, borderWidth: 1, borderColor: colors.border },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  statLabel: { color: colors.muted, fontSize: 11, marginTop: 2 },
  section: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 26, marginBottom: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cardAlt, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, marginRight: 8, borderWidth: 1, borderColor: colors.border },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600', marginLeft: 8 },
  course: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  courseIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  courseTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  courseSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
