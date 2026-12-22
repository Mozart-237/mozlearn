import React from 'react';
import { Text, View } from 'react-native';
import { Card, ListItem, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { fmt } from '../../features/adaptive/logic';
import { loadProfile } from '../../features/gamify/repository';
import { MockGamifyTransport } from '../../features/gamify/transport';
import { Banner, Body, Note, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

const transport = new MockGamifyTransport(); // à remplacer par HttpGamifyTransport quand le serveur existe (docs/integration/c2.md)

export default function Ranking() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_c2;
  const state = useLoad(async (d, uid) => {
    const profile = await loadProfile(d, uid, todayLocal());
    return { profile, board: await transport.leaderboard({ label: w.you, xp: profile.xp }), rewards: await transport.rewards() };
  }, [w.you]);
  return (
    <Page title={w.rankingTitle}>
      <Body state={state}>
        {({ profile: p, board, rewards }) => (
          <View style={styles.col}>
            <SectionTitle>{w.rankingWeek}</SectionTitle>
            <Card>
              <Text style={styles.body}>{w.weekXp} : {p.weekXp}</Text>
              <Text style={styles.body}>{w.lastWeekXp} : {p.lastWeekXp}</Text>
              <Text style={styles.strong}>{p.weekXp > p.lastWeekXp ? w.rankingUp : p.weekXp === p.lastWeekXp ? w.rankingSame : w.rankingDown}</Text>
            </Card>
            <SectionTitle>{w.rankingLocal}</SectionTitle>
            {board.simulated ? <Banner text={`${w.simulation} ${w.rankingBlocked}`} /> : null}
            {board.entries.map((e, i) => <ListItem key={`${e.rank}-${e.label}`} index={i} title={`${e.label}${e.self ? '' : ''}`} subtitle={fmt(w.rankN, { n: e.rank })} icon="podium-outline" right={<Text style={styles.strong}>{e.xp} XP</Text>} />)}
            <SectionTitle>{w.rewardsTitle}</SectionTitle>
            {rewards.simulated ? <Banner text={`${w.simulation} ${w.rewardsBlocked}`} /> : null}
            {rewards.rewards.length === 0 ? <Note text={w.rewardsEmpty} /> : rewards.rewards.map((r) => <ListItem key={r.id} title={r.title} subtitle={r.detail ?? undefined} icon="gift-outline" />)}
          </View>
        )}
      </Body>
    </Page>
  );
}
