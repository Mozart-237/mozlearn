import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, Chip, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadCountryOptions, loadCriteria, loadExamRows } from '../../features/catalog2/repository';
import { checkEligibility, recommend, type EligibilityResult, type Profile } from '../../features/catalog2/eligibility';
import { LEVEL_ORDER, type LevelCode } from '../../features/catalog2/model';
import { Body, Page, go, useLoad } from '../../features/catalog2/ui';
import { todayLocal } from '../../features/onboarding/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const tone = (s: string) => (s === 'ok' || s === 'eligible' ? 'success' : s === 'fail' || s === 'not_eligible' ? 'danger' : 'warning') as 'success' | 'danger' | 'warning';

export default function EligibilityScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [birth, setBirth] = useState('');
  const [series, setSeries] = useState('');
  const [level, setLevel] = useState<LevelCode | null>(null);
  const [iso, setIso] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const state = useLoad(async (d) => ({ rows: await loadExamRows(d, lang), crit: await loadCriteria(d), countries: await loadCountryOptions(d, lang) }), [lang]);
  const today = todayLocal();

  const run = () => {
    if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) { setError(w.invalidDate); return; }
    setError(null);
    setProfile({ birthDate: birth || null, level, series: series.trim() || null, countryIso: iso });
  };
  const label = (code: string) => (w.checks as Record<string, string>)[code] ?? code;

  return (
    <Page title={w.eligTitle} subtitle={w.eligIntro}>
      <Body state={state}>
        {(d) => {
          const withCrit = d.rows.map((r) => ({ ...r, criteria: d.crit.get(r.id) ?? [] }));
          const one = id ? withCrit.find((r) => r.id === id) : null;
          const res: EligibilityResult | null = profile && one ? checkEligibility(profile, one, today) : null;
          const recs = profile && !one ? recommend(profile, withCrit, today, 10) : [];
          return (
            <View style={styles.col}>
              {one && <Text style={styles.strong}>{one.name}</Text>}
              <Input label={w.birthDate} value={birth} onChangeText={setBirth} keyboardType="numbers-and-punctuation" error={error ?? undefined} />
              <Input label={w.series} value={series} onChangeText={setSeries} autoCapitalize="characters" />
              <Text style={styles.small}>{w.yourLevel}</Text>
              <View style={styles.wrap}>{LEVEL_ORDER.map((l) => <Chip key={l} label={w.levels[l]} selected={level === l} onPress={() => setLevel(level === l ? null : l)} />)}</View>
              <Text style={styles.small}>{w.yourCountry}</Text>
              <View style={styles.wrap}>{d.countries.map((c) => <Chip key={c.iso2} label={c.name} selected={iso === c.iso2} onPress={() => setIso(iso === c.iso2 ? null : c.iso2)} />)}</View>
              <Button label={w.check} onPress={run} fullWidth />
              {res && (
                <Card>
                  <Pill label={w.verdicts[res.verdict]} tone={tone(res.verdict)} />
                  {res.checks.map((c, i) => <Text key={i} style={styles.body}>{c.status === 'ok' ? w.statusOk : c.status === 'fail' ? w.statusFail : w.statusUnknown} · {label(c.code)}{c.detail ? ` : ${c.detail}` : ''}</Text>)}
                </Card>
              )}
              {profile && !one && (
                <View style={styles.col}>
                  <SectionTitle>{w.recommended}</SectionTitle>
                  {recs.map((r, i) => (
                    <ListItem key={r.exam.id} index={i} icon="school-outline" title={r.exam.name} subtitle={`${w.verdicts[r.result.verdict]}${r.exactLevel ? ` · ${w.exactLevel}` : ''}`}
                      onPress={() => go(router, `/catalog/sheet?id=${r.exam.id}`)} right={<Pill label={w.reliability[r.exam.rel]} tone={r.exam.rel === 'confirmed' ? 'success' : 'warning'} />} />
                  ))}
                  {recs.length === 0 && <Text style={styles.body}>{w.empty}</Text>}
                </View>
              )}
              <Text style={styles.small}>{w.toConfirm}</Text>
            </View>
          );
        }}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
