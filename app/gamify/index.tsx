import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '../../components/ui/Button';
import { Card, HeroCard, ProgressBar, SectionTitle } from '../../components/ui/Display';
import { Confetti, CountUp } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import { fmt } from '../../features/adaptive/logic';
import { XP } from '../../features/gamify/logic';
import { acceptChallenge, claimChallenge, loadChallenges, loadProfile } from '../../features/gamify/repository';
import { Body, Note, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Gamify() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const w = t.wp_c2;
  const router = useRouter();
  const today = todayLocal();
  const [party, setParty] = useState(false);
  const state = useLoad(async (d, uid) => ({ uid, profile: await loadProfile(d, uid, today), challenges: await loadChallenges(d, uid, today) }));
  const fresh = state.data?.profile.fresh.length ?? 0;
  useEffect(() => { if (fresh > 0) { setParty(true); const id = setTimeout(() => setParty(false), 3500); return () => clearTimeout(id); } return undefined; }, [fresh]);
  const names = w.challenges as Record<string, string>;
  return (
    <Page title={w.gamTitle} subtitle={w.gamIntro}>
      <Confetti active={party} />
      <Body state={state}>
        {({ uid, profile: p, challenges }) => (
          <View style={styles.col}>
            <HeroCard>
              <Text style={styles.onHero}>{fmt(w.levelN, { n: p.level.level })}</Text>
              <CountUp value={p.xp} suffix=" XP" style={styles.onHeroBig} />
              <ProgressBar value={p.level.ratio} />
              <Text style={styles.onHero}>{fmt(w.xpNext, { n: p.level.needed - p.level.into })}</Text>
            </HeroCard>
            {p.fresh.length > 0 ? <Text style={styles.strong} accessibilityLiveRegion="polite">{w.badgeNew} {p.fresh.map((c) => (w.badges as Record<string, string>)[c]).join(', ')}</Text> : null}
            <View style={styles.row}>
              <Card><Text style={styles.label}>{w.streakNow}</Text><Text style={styles.big}>{p.current}</Text><Text style={styles.small}>{w.daysUnit}</Text></Card>
              <Card><Text style={styles.label}>{w.streakBest}</Text><Text style={styles.big}>{p.best}</Text><Text style={styles.small}>{w.daysUnit}</Text></Card>
              <Card><Text style={styles.label}>{w.weekXp}</Text><Text style={styles.big}>{p.weekXp}</Text><Text style={styles.small}>XP</Text></Card>
            </View>
            <SectionTitle>{w.challengesTitle}</SectionTitle>
            <Note text={w.challengesIntro} />
            {challenges.map((c) => (
              <Card key={c.tpl} accessibilityLabel={names[c.tpl]}>
                <Text style={styles.strong}>{names[c.tpl]}</Text>
                <ProgressBar value={c.ratio} />
                <Text style={styles.small}>{fmt(w.progressN, { v: Math.min(c.value, c.target), t: c.target })}</Text>
                {c.claimed ? <Text style={styles.strong}>{w.claimed}</Text>
                  : !c.accepted ? <Button label={w.accept} variant="secondary" onPress={() => { if (db) acceptChallenge(db, uid, c.tpl, today).then(state.reload).catch(() => {}); }} />
                  : c.done ? <Button label={fmt(w.claim, { n: XP.challenge })} icon="trophy-outline" onPress={() => { if (db) claimChallenge(db, uid, c.tpl, today).then(state.reload).catch(() => {}); }} />
                  : <Text style={styles.small}>{w.inProgress}</Text>}
              </Card>
            ))}
            <SectionTitle>{w.xpHow}</SectionTitle>
            <Note text={w.xpHowBody} />
            <Button label={w.badgesTitle} variant="secondary" icon="ribbon-outline" onPress={() => router.push('/gamify/badges' as never)} />
            <Button label={w.rankingTitle} variant="secondary" icon="podium-outline" onPress={() => router.push('/gamify/ranking' as never)} />
          </View>
        )}
      </Body>
    </Page>
  );
}
