import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Card, HeroCard, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import { FadeIn } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import { listOralSessions, listPrompts, type OralItem, type PromptItem } from '../../features/written/repository';
import { formatClock } from '../../features/written/logic';
import { kindLabel } from '../../features/written/ui/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

const useStyles = makeStyles((colors) => ({
  tag: { color: colors.onHero, opacity: 0.85, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: colors.onHero, fontSize: font.title, fontWeight: '900', marginTop: spacing.sm },
  heroBody: { color: colors.onHero, opacity: 0.9, fontSize: font.small, lineHeight: 20, marginTop: spacing.sm },
  muted: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  gap: { marginTop: spacing.lg },
}));

export default function OralHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const c = t.wp_d2;
  const router = useRouter();
  const [prompts, setPrompts] = useState<PromptItem[] | null>(null);
  const [sessions, setSessions] = useState<OralItem[]>([]);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (!db) return;
    setFailed(false);
    Promise.all([listPrompts(db, lang, 'oral'), listOralSessions(db, lang, 8)]).then(([p, s]) => { setPrompts(p); setSessions(s); }).catch(() => setFailed(true));
  }, [db, lang]);
  useEffect(load, [load]);

  const header = <ScreenHeader title={c.oralTitle} onBack={() => router.back()} backLabel={t.common.back} />;
  if (failed) return (<Screen>{header}<StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} /></Screen>);
  if (!prompts) return (<Screen>{header}<Skeleton height={140} radiusSize={20} style={{ marginBottom: 14 }} /><Skeleton height={64} radiusSize={16} /></Screen>);

  const groups: [string, string][] = [['interview', c.interviewBank], ['situation', c.situationBank], ['presentation', c.presentationBank]];
  return (
    <Screen>
      {header}
      <FadeIn>
        <HeroCard>
          <Text style={styles.tag}>{c.oHeroTag}</Text>
          <Text style={styles.heroTitle}>{c.oHeroTitle}</Text>
          <Text style={styles.heroBody}>{c.oHeroBody}</Text>
        </HeroCard>
      </FadeIn>
      {groups.map(([kind, title]) => {
        const list = prompts.filter((p) => p.kind === kind);
        if (!list.length) return null;
        return (
          <View key={kind} style={styles.gap}>
            <SectionTitle>{title}</SectionTitle>
            {list.map((p, i) => (
              <ListItem key={p.id} index={i} icon="mic-outline" title={p.title}
                subtitle={`${c.speak} ${formatClock(p.speakSec)}${p.prepSec ? ` · ${c.prep} ${formatClock(p.prepSec)}` : ''}`}
                right={<Pill label={`${c.example} · ${c.notReviewed}`} tone="warning" />}
                onPress={() => router.push({ pathname: '/oral/session', params: { prompt: p.id } })} />
            ))}
          </View>
        );
      })}
      <View style={styles.gap}>
        <SectionTitle>{c.progOral}</SectionTitle>
        {sessions.length === 0 ? <Text style={styles.muted}>{c.progEmpty}</Text> : sessions.map((s, i) => (
          <ListItem key={s.id} index={i} icon="checkmark-done-outline" title={s.title || kindLabel(c, s.kind)} subtitle={`${kindLabel(c, s.kind)} · ${formatClock(s.elapsedSec)}${s.selfPercent != null ? ` · ${s.selfPercent} %` : ''}`} />
        ))}
        <Card style={styles.gap} onPress={() => router.push('/written/progress')} accessibilityLabel={c.progressTitle}>
          <Text style={styles.muted}>{c.progressTitle}</Text>
        </Card>
      </View>
    </Screen>
  );
}
