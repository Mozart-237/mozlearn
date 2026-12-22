import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

// Logo + nom : « Moz » suit le thème, « Learn » reste orange comme sur le logo
export default function Logo({ size = 40 }) {
  const { colors, mode } = useTheme();
  return (
    <View style={styles.row}>
      <View
        style={[
          styles.mark,
          {
            width: size,
            height: size,
            borderRadius: size * 0.3,
            borderWidth: mode === 'light' ? 1 : 0,
            borderColor: colors.border,
          },
        ]}
      >
        <Image
          source={require('../icon-1.png')}
          style={{ width: size * 1.25, height: size * 1.25 }}
          resizeMode="contain"
        />
      </View>
      <Text style={[styles.word, { fontSize: size * 0.58, color: colors.text }]}>
        Moz<Text style={{ color: colors.brand }}>Learn</Text>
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
  word: { fontWeight: '800', letterSpacing: -0.5 },
});
