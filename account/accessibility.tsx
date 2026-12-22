import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Chip, SectionTitle, Toggle } from '../../components/ui/Display';
import { Intro, Note } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { A11Y_DEFAULT, COLOR_BLIND, TEXT_SCALES, contrastRatio, isDefaultA11y, type ColorBlindMode } from '../../features/identity/a11y';
import { fill } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles, useTheme } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  label: { color: colors.muted, fontSize: font.small, fontWeight: '700', marginBottom: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  toggleText: { flex: 1, marginEnd: spacing.lg },
  title: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: font.caption, marginTop: 2, lineHeight: 17 },
  previewTitle: { color: colors.text, fontSize: font.subtitle, fontWeight: '800' },
  previewBody: { color: colors.text, fontSize: font.body, marginTop: spacing.sm },
  swatches: { flexDirection: 'row', marginTop: spacing.md, gap: spacing.sm },
  swatch: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  swatchText: { color: '#FFFFFF', fontSize: font.caption, fontWeight: '800' },
  caption: { backgroundColor: 'rgba(0,0,0,0.78)', borderRadius: 8, padding: spacing.sm, marginTop: spacing.md },
  captionText: { color: '#FFFFFF', fontSize: font.small, textAlign: 'center' },
}));

export default function AccessibilityScreen() {
  const { styles, colors } = useStyles();
  const { t } = useApp();
  const router = useRouter();
  const { a11y, setA11y, reading } = useTheme();
  const m = t.wp_a1;

  const scaleLabel = (s: number) => `${Math.round(s * 100)} %`;
  const cbLabel: Record<ColorBlindMode, string> = { none: m.cbNone, protanopia: m.cbProtanopia, deuteranopia: m.cbDeuteranopia, tritanopia: m.cbTritanopia };
  const toggle = (key: 'highContrast' | 'dyslexia' | 'captions' | 'transcripts' | 'signLanguage', title: string, hint: string) => (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Toggle value={a11y[key]} onChange={(v) => setA11y({ [key]: v })} label={title} />
    </View>
  );
  const ratio = contrastRatio(colors.text, colors.bg).toFixed(1);
  const textStyle = { letterSpacing: reading.letterSpacing, lineHeight: font.body * reading.lineHeightMul };

  return (
    <Screen>
      <ScreenHeader title={m.a11yTitle} onBack={() => router.back()} backLabel={t.common.back} />
      <Intro text={m.a11yIntro} />
      <Note text={m.a11yScreenReader} icon="ear-outline" />

      <SectionTitle>{m.textSizeSection}</SectionTitle>
      <View style={styles.row} accessibilityRole="radiogroup">
        {TEXT_SCALES.map((s) => <Chip key={s} label={scaleLabel(s)} selected={a11y.textScale === s} onPress={() => setA11y({ textScale: s })} />)}
      </View>

      <SectionTitle>{m.visionSection}</SectionTitle>
      <Card>
        {toggle('highContrast', m.highContrast, m.highContrastHint)}
        {toggle('dyslexia', m.dyslexia, m.dyslexiaHint)}
        <Text style={[styles.label, { marginTop: spacing.md }]}>{m.colorBlindLabel}</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {COLOR_BLIND.map((c) => <Chip key={c} label={cbLabel[c]} selected={a11y.colorBlind === c} onPress={() => setA11y({ colorBlind: c })} />)}
        </View>
      </Card>

      <SectionTitle>{m.mediaSection}</SectionTitle>
      <Card>
        {toggle('captions', m.captions, m.captionsHint)}
        {toggle('transcripts', m.transcripts, m.transcriptsHint)}
        {toggle('signLanguage', m.signLanguage, m.signLanguageHint)}
      </Card>
      <Text style={[styles.hint, { marginTop: spacing.sm }]}>{m.mediaHonest}</Text>

      <SectionTitle>{m.previewSection}</SectionTitle>
      <Card>
        <Text style={[styles.previewTitle, textStyle]}>{m.previewTitle}</Text>
        <Text style={[styles.previewBody, textStyle]}>{m.previewBody}</Text>
        <View style={styles.swatches}>
          <View style={[styles.swatch, { backgroundColor: colors.success }]}><Text style={styles.swatchText}>{m.previewOk}</Text></View>
          <View style={[styles.swatch, { backgroundColor: colors.danger }]}><Text style={styles.swatchText}>{m.previewWrong}</Text></View>
          <View style={[styles.swatch, { backgroundColor: colors.warning }]}><Text style={styles.swatchText}>{m.previewWarn}</Text></View>
        </View>
        {a11y.captions ? <View style={styles.caption}><Text style={styles.captionText}>{m.previewCaption}</Text></View> : null}
        <Text style={[styles.hint, { marginTop: spacing.md }]}>{fill(m.contrastMeasured, { ratio })}</Text>
      </Card>

      <View style={{ height: spacing.lg }} />
      <Button label={m.resetDefaults} variant="ghost" fullWidth disabled={isDefaultA11y(a11y)} onPress={() => setA11y(A11Y_DEFAULT)} />
    </Screen>
  );
}
