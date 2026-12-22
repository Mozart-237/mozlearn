import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '../../components/ui/Button';
import { Card, Chip, ProgressBar, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { APTITUDE_ITEMS, INTEREST_ITEMS, aptitudeProfile, hollandCode, isComplete, scoreInterests, suggestedCategories } from '../../features/orientation/logic';
import { loadAnswers, resetAnswers, saveAnswer } from '../../features/orientation/repository';
import { Banner, Body, Page, go, useLoad, useStyles } from '../../features/postexam2/ui';

export default function OrientationTest() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const router = useRouter();
  const w = t.wp_b2;
  const items = w.items as Record<string, string>;
  const state = useLoad(async (d, uid) => ({ uid, answers: await loadAnswers(d, uid) }));
  const [local, setLocal] = useState<Record<string, number>>({});
  const types = w.riasec as Record<string, string>;
  const cats = w.cats as Record<string, string>;

  return (
    <Page title={w.testTitle} subtitle={w.testIntro}>
      <Banner text={w.testDisclaimer} />
      <Body state={state}>
        {({ uid, answers: saved }) => {
          const answers = { ...saved, ...local };
          const complete = isComplete(answers);
          const code = hollandCode(answers);
          const prof = aptitudeProfile(answers);
          const rate = (id: string) => (
            <Card key={id}>
              <Text style={styles.body}>{items[id]}</Text>
              <View style={styles.wrap}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Chip key={n} label={String(n)} selected={answers[id] === n} onPress={() => {
                    setLocal((l) => ({ ...l, [id]: n }));
                    if (db) saveAnswer(db, uid, id, n).catch(() => {});
                  }} />
                ))}
              </View>
            </Card>
          );
          return (
            <View style={styles.col}>
              <Text style={styles.small}>{w.scaleHelp}</Text>
              <SectionTitle>{w.interestsTitle}</SectionTitle>
              {INTEREST_ITEMS.map((i) => rate(i.id))}
              <SectionTitle>{w.aptitudesTitle}</SectionTitle>
              {APTITUDE_ITEMS.map((a) => rate(a))}
              <SectionTitle>{w.resultTitle}</SectionTitle>
              {!complete ? <Text style={styles.small}>{w.answerAll}</Text> : (
                <Card>
                  <Text style={styles.strong}>{w.yourCode}: {code}</Text>
                  {scoreInterests(answers).map((s) => (
                    <View key={s.type} style={{ marginTop: 8 }}>
                      <Text style={styles.small}>{types[s.type]} · {s.pct}%</Text>
                      <ProgressBar value={s.pct / 100} />
                    </View>
                  ))}
                  <Text style={[styles.strong, { marginTop: 12 }]}>{w.strengths}</Text>
                  <Text style={styles.body}>{prof.strong.length ? prof.strong.map((a) => items[a]).join(' · ') : w.none}</Text>
                  <Text style={[styles.strong, { marginTop: 12 }]}>{w.toWork}</Text>
                  <Text style={styles.body}>{prof.work.length ? prof.work.map((a) => items[a]).join(' · ') : w.none}</Text>
                  <Text style={[styles.strong, { marginTop: 12 }]}>{w.explorePaths}</Text>
                  <Text style={styles.body}>{suggestedCategories(code).map((c) => cats[c] ?? c).join(' · ')}</Text>
                  <Button label={w.openCatalog} variant="secondary" icon="search-outline" onPress={() => go(router, '/catalog/explore')} style={{ marginTop: 12 }} />
                </Card>
              )}
              <Button label={w.restart} variant="ghost" icon="refresh-outline" onPress={() => { if (db) resetAnswers(db, uid).then(() => { setLocal({}); state.reload(); }).catch(() => {}); }} />
            </View>
          );
        }}
      </Body>
    </Page>
  );
}
