import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listStudyLessons, type LessonRow } from '../../features/study/repository';
import { installDemoPack } from '../../features/study/seed';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function StudyHome() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [lessons, setLessons] = useState<LessonRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const c = t.wp_c1;

  const load = useCallback(async () => {
    if (!db) return;
    try {
      setFailed(false);
      setLessons(await listStudyLessons(db, lang));
    } catch {
      setFailed(true);
      setLessons([]);
    }
  }, [db, lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const install = async () => {
    if (!db) return;
    setBusy(true);
    try {
      const r = await installDemoPack(db);
      if (!r.ok) setFailed(true);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const go = (pathname: string) => router.push(pathname as never);
  const hasDemo = (lessons ?? []).some((l) => l.ai);

  return (
    <Screen>
      <ScreenHeader title={c.studyTitle} subtitle={c.studyIntro} onBack={() => router.back()} backLabel={t.common.back} />

      <SectionTitle>{c.toolsHeader}</SectionTitle>
      <ListItem index={0} title={c.cardsTitle} subtitle={c.hubCardsSub} icon="albums-outline" onPress={() => go('/study/cards')} />
      <ListItem index={1} title={c.mapsTitle} subtitle={c.mapsIntro} icon="git-network-outline" tone="success" onPress={() => go('/study/maps')} />
      <ListItem index={2} title={c.qcmTitle} subtitle={c.hubQcmSub} icon="help-circle-outline" tone="warning" onPress={() => go('/study/qcm')} />
      <ListItem index={3} title={c.searchTitle} subtitle={c.hubSearchSub} icon="search-outline" onPress={() => go('/study/search')} />
      <ListItem index={4} title={c.statsTitle} subtitle={c.hubStatsSub} icon="bar-chart-outline" tone="brand" onPress={() => go('/study/stats')} />
      <ListItem index={5} title={c.notesTitle} subtitle={c.hubNotesSub} icon="bookmarks-outline" onPress={() => go('/study/notes')} />

      <SectionTitle>{c.lessonsHeader}</SectionTitle>
      {lessons === null ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={68} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} actionLabel={t.common.retry} onAction={load} />
      ) : lessons.length === 0 ? (
        <StateView kind="empty" title={c.noLessons} body={c.noLessonsBody} />
      ) : (
        lessons.map((l, i) => (
          <ListItem
            key={l.id}
            index={i}
            title={l.title}
            subtitle={[l.topicName, l.durationMin ? `${l.durationMin} ${c.minutes}` : null].filter(Boolean).join(' · ')}
            icon={l.format === 'latex' ? 'function-outline' : 'document-text-outline'}
            right={
              <View style={styles.tags}>
                <Pill label={l.format === 'latex' ? c.tagLatex : c.tagRichtext} tone="primary" />
                {!l.reviewed ? <Pill label={l.ai ? `${c.tagAi} · ${c.tagNotReviewed}` : c.tagNotReviewed} tone="warning" /> : null}
              </View>
            }
            onPress={() => router.push({ pathname: '/study/lesson', params: { id: l.id } })}
          />
        ))
      )}

      {lessons !== null && !failed && !hasDemo ? (
        <Card style={styles.demo}>
          <Text style={styles.demoTitle}>{c.qcmLabel}</Text>
          <Text style={styles.demoBody}>{c.qcmIntro}</Text>
          <Button label={c.startSession} icon="download-outline" onPress={install} loading={busy} fullWidth style={styles.demoBtn} />
        </Card>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  tags: { alignItems: 'flex-end', gap: 4 },
  demo: { marginTop: spacing.lg, borderColor: colors.warning },
  demoTitle: { color: colors.warning, fontSize: font.body, fontWeight: '800' },
  demoBody: { color: colors.muted, fontSize: font.small, marginTop: 4, lineHeight: 20 },
  demoBtn: { marginTop: spacing.md },
}));
