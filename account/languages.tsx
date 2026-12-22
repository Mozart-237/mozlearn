import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, Chip, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { Intro, LoadingBlock, Note, SimBanner } from '../../components/identity/Common';
import { useApp } from '../../state/AppContext';
import { getMessages, type Lang } from '../../i18n';
import { getSetting, setSetting } from '../../db/settings';
import type { LanguagePackManifest } from '../../features/identity/langpacks';
import { installPack, listInstalledPacks, removePack, type InstalledPack } from '../../features/identity/securityRepository';
import { errorCodeOf, errorText, fill, useIdentity } from '../../features/identity/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 18, marginTop: spacing.sm, marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: font.small, marginVertical: spacing.sm },
}));

export default function LanguagesScreen() {
  const { styles } = useStyles();
  const { t, lang, setLang } = useApp();
  const router = useRouter();
  const { db, loaded, transport } = useIdentity();
  const m = t.wp_a1;
  const [installed, setInstalled] = useState<InstalledPack[] | null>(null);
  const [available, setAvailable] = useState<LanguagePackManifest[]>([]);
  const [active, setActive] = useState('');
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!db) return;
    setInstalled(await listInstalledPacks(db));
    setActive((await getSetting(db, 'a1_active_langpack')) ?? '');
    try { setAvailable(await transport.listLanguagePacks()); setOffline(false); } catch { setOffline(true); }
  }, [db, transport]);
  useEffect(() => { refresh().catch(() => setInstalled([])); }, [refresh]);

  const header = <ScreenHeader title={m.languagesTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (!db || !loaded || !installed) return <Screen>{header}<LoadingBlock /></Screen>;

  const official: { id: Lang; name: string }[] = [
    { id: 'fr', name: m.langFr }, { id: 'en', name: m.langEn }, { id: 'ar', name: m.langAr }, { id: 'pt', name: m.langPt },
  ];
  const todo = available.filter((a) => !installed.some((i) => i.code === a.code && i.version >= a.version));

  const download = async (p: LanguagePackManifest) => {
    setBusy(p.code); setError(null);
    try {
      const r = await transport.downloadLanguagePack(p.code);
      await installPack(db, r.manifest, r.strings, getMessages(r.manifest.baseLang));
      await refresh();
    } catch (e) { setError(errorText(t, errorCodeOf(e))); } finally { setBusy(''); }
  };
  const activate = async (code: string) => { await setSetting(db, 'a1_active_langpack', code); setActive(code); };
  const remove = async (code: string) => { await removePack(db, code); await refresh(); };

  return (
    <Screen>
      {header}
      {transport.simulated ? <SimBanner text={m.simBanner} /> : null}
      <Intro text={m.languagesIntro} />

      <SectionTitle>{m.officialSection}</SectionTitle>
      <View style={styles.row} accessibilityRole="radiogroup">
        {official.map((o) => <Chip key={o.id} label={o.name} selected={lang === o.id} onPress={() => { setLang(o.id).catch(() => undefined); }} />)}
      </View>
      <Text style={styles.hint}>{m.rtlHint}</Text>

      <SectionTitle>{m.localSection}</SectionTitle>
      <Note text={m.localFrameNote} icon="construct-outline" />
      {installed.length === 0 ? <Text style={styles.hint}>{m.noInstalled}</Text> : null}
      {installed.map((p, i) => (
        <Card key={p.code} style={{ marginBottom: spacing.md }}>
          <ListItem
            index={i} icon="language-outline" title={`${p.nativeName} (${p.name})`}
            subtitle={fill(m.packInfo, { coverage: Math.round(p.coverage * 100), version: p.version })}
            right={<Pill label={p.reviewed ? m.reviewed : m.notReviewed} tone={p.reviewed ? 'success' : 'warning'} />}
          />
          <Button label={active === p.code ? m.packDeactivate : m.packActivate} variant="secondary" onPress={() => activate(active === p.code ? '' : p.code)} />
          <Button label={m.packRemove} variant="ghost" onPress={() => remove(p.code)} />
        </Card>
      ))}

      <SectionTitle>{m.availableSection}</SectionTitle>
      {offline ? <Note tone="warning" icon="cloud-offline-outline" text={m.packsOffline} /> : null}
      {!offline && todo.length === 0 ? <Text style={styles.hint}>{transport.simulated ? m.noPacksSim : m.noPacks}</Text> : null}
      {todo.map((p, i) => (
        <Card key={p.code} style={{ marginBottom: spacing.md }}>
          <ListItem index={i} icon="cloud-download-outline" title={`${p.nativeName} (${p.name})`} subtitle={p.coverage === null ? m.coverageUnknown : fill(m.coverageAnnounced, { coverage: Math.round(p.coverage * 100) })} right={<Pill label={p.reviewed ? m.reviewed : m.notReviewed} tone={p.reviewed ? 'success' : 'warning'} />} />
          <Button label={m.packDownload} icon="download-outline" loading={busy === p.code} onPress={() => download(p)} />
        </Card>
      ))}
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </Screen>
  );
}
