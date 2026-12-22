import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, Chip, HeroCard, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { FadeIn } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import { listEssays, listPrompts, type EssayItem, type PromptItem } from '../../features/written/repository';
import { WRITTEN_KINDS } from '../../features/written/logic';
import { kindLabel, statusLabel } from '../../features/written/ui/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  tag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: colors.onHero, fontSize: font.title, fontWeight: '900', marginTop: spacing.sm },
  heroBody: { color: colors.onHero, opacity: 0.9, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  gap: { marginTop: spacing.lg },
}));

export default function WrittenHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d2;
  const router = useRouter();
  const [prompts, setPrompts] = useState<PromptItem[] | null>(null);
  const [essays, setEssays] = useState<EssayItem[]>([]);
  const [failed, setFailed] = useState(false);
  const [freeTitle, setFreeTitle] = useState('');
  const [freeKind, setFreeKind] = useState<string>('dissertation');

  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listPrompts(db, lang, 'written'), listEssays(db, lang, 10)]).then(([p, e]) => { setPrompts(p); setEssays(e); }).catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const header = <ScreenHeader title={c.writtenTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!prompts) return (<Screen>{header}<Skeleton height={140} radiusSize={20} style={{ marginBottom: 14 }} /><Skeleton height={64} radiusSize={16} /></Screen>);

  return (
    <Screen>
      {header}
      <FadeIn>
        <HeroCard>
          <Text style={styles.tag}>{c.wHeroTag}</Text>
          <Text style={styles.heroTitle}>{c.wHeroTitle}</Text>
          <Text style={styles.heroBody}>{c.wHeroBody}</Text>
        </HeroCard>
      </FadeIn>

      <View style={styles.gap}>
        <SectionTitle>{c.draftsTitle}</SectionTitle>
        {essays.length === 0 ? (
          <Text style={styles.muted}>{c.noDrafts}</Text>
        ) : essays.map((e, i) => (
          <ListItem key={e.id} index={i} icon="document-text-outline" title={e.title || kindLabel(c, e.kind)}
            subtitle={`${statusLabel(c, e.status)} · ${e.wordCount} ${c.words}${e.selfPercent != null ? ` · ${e.selfPercent} %` : ''}`}
            onPress={() => router.push({ pathname: e.status === 'draft' ? '/written/editor' : '/written/evaluate', params: { essay: e.id } })} />
        ))}
        <Button label={t.wp_d2.progressTitle} variant="secondary" icon="trending-up-outline" onPress={() => router.push('/written/progress')} style={{ marginTop: spacing.md }} />
      </View>

      <View style={styles.gap}>
        <SectionTitle>{c.bankTitle}</SectionTitle>
        {prompts.map((p, i) => (
          <ListItem key={p.id} index={i} icon="create-outline" title={p.title}
            subtitle={`${kindLabel(c, p.kind)}${p.durationMin ? ` · ${p.durationMin} ${c.minutes}` : ''}${p.wordsTarget ? ` · ${p.wordsTarget} ${c.words}` : ''}`}
            right={p.isExample ? <Pill label={`${c.example} · ${c.notReviewed}`} tone="warning" /> : undefined}
            onPress={() => router.push({ pathname: '/written/editor', params: { prompt: p.id } })} />
        ))}
      </View>

      <Card style={styles.gap}>
        <SectionTitle>{c.freeTopic}</SectionTitle>
        <Text style={styles.muted}>{c.freeTopicSub}</Text>
        <View style={styles.row}>
          {WRITTEN_KINDS.map((k) => <Chip key={k} label={kindLabel(c, k)} selected={freeKind === k} onPress={() => setFreeKind(k)} />)}
        </View>
        <Input label={c.freeTitleLabel} value={freeTitle} onChangeText={setFreeTitle} accessibilityLabel={c.freeTitleLabel} />
        <Button label={c.timerStart} icon="play-outline" disabled={!freeTitle.trim()} onPress={() => router.push({ pathname: '/written/editor', params: { custom: freeTitle.trim(), kind: freeKind } })} />
      </Card>
    </Screen>
  );
}
