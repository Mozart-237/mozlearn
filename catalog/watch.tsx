import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { loadAlerts, loadSources, officialDomains } from '../../features/catalog2/repository';
import { checkLink, type LinkCheck } from '../../features/catalog2/integrity';
import { Body, Page, go, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function WatchScreen() {
  const { styles } = useStyles();
  const { t, lang } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const [url, setUrl] = useState('');
  const [res, setRes] = useState<LinkCheck | null>(null);
  const state = useLoad(async (d) => ({ sources: await loadSources(d), domains: await officialDomains(d), alerts: await loadAlerts(d, lang) }), [lang]);

  return (
    <Page title={w.watchTitle} subtitle={w.watchIntro}>
      <Body state={state}>
        {(d) => (
          <View style={styles.col}>
            <Text style={styles.warn}>{w.neverPay}</Text>
            <SectionTitle>{w.verifyLink}</SectionTitle>
            <Input label={w.linkPlaceholder} value={url} onChangeText={(v) => { setUrl(v); setRes(null); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <Button label={w.checkIt} onPress={() => setRes(checkLink(url, d.domains))} disabled={!url.trim()} />
            {res && (
              <Card>
                <Pill label={res.verdict === 'official' ? w.linkOfficial : w.linkUnknown} tone={res.verdict === 'official' && res.warnings.length === 0 ? 'success' : 'warning'} />
                {res.warnings.map((x) => <Text key={x} style={styles.warn}>• {w.linkWarnings[x]}</Text>)}
              </Card>
            )}
            <SectionTitle>{w.alertsTitle}</SectionTitle>
            {d.alerts.length === 0 ? <Text style={styles.small}>{w.alertsEmpty}</Text> : d.alerts.map((a, i) => (
              <ListItem key={a.id} index={i} icon="warning-outline" tone="warning" title={a.title} subtitle={`${(w.alertKinds as Record<string, string>)[a.kind] ?? a.kind} · ${a.body}${a.verified ? '' : ` · ${w.notVerifiedAlert}`}`} />
            ))}
            <SectionTitle>{w.officialSources}</SectionTitle>
            {d.sources.map((s, i) => (
              <ListItem key={s.id} index={i} icon="globe-outline" title={s.label} subtitle={s.domain ?? w.noDomain}
                onPress={s.domain ? () => Linking.openURL(`https://${s.domain}`).catch(() => {}) : undefined} />
            ))}
            <Button label={w.reportSomething} variant="secondary" icon="flag-outline" onPress={() => go(router, '/catalog/report')} />
          </View>
        )}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  warn: { color: colors.warning, fontSize: font.small, lineHeight: 20, fontWeight: '600' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
