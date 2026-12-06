import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { colors } from '../theme';

export default function Logo({ size = 40 }) {
  return (
    <View style={styles.row}>
      <View
        style={[
          styles.mark,
          { width: size, height: size, borderRadius: size * 0.3 },
        ]}
      >
        <Image
          source={require('../icon-1.png')}
          style={{ width: size * 1.25, height: size * 1.25 }}
          resizeMode="contain"
        />
      </View>
      <Text style={[styles.word, { fontSize: size * 0.58 }]}>
        Moz<Text style={styles.accent}>Learn</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  mark: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 10,
  },
  word: { color: colors.text, fontWeight: '800', letterSpacing: -0.5 },
  accent: { color: '#F7841A' },
});
