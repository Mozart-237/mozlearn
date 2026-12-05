import React from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import Footer from './components/Footer';

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.content}>
        <Text style={styles.title}>MozLearn</Text>
        <Text style={styles.subtitle}>
          Prépare tes concours, où que tu sois.
        </Text>
      </View>
      <Footer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: 40 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 36, fontWeight: 'bold', color: '#0F766E' },
  subtitle: { fontSize: 16, color: '#334155', marginTop: 8, textAlign: 'center' },
});
