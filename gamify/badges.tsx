import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Card, IconTile, Pill } from '../../components/ui/Display';
import { Confetti } from '../../components/ui/Motion';
import { useApp } from '../../state/AppContext';
import { BADGES } from '../../features/gamify/logic';
import { loadProfile } from '../../features/gamify/repository';
import { Body, Note, Page, todayLocal, useLoad, useStyles } from '../../features/adaptive/ui';

export default function Badges() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_c2;
  const [party, setParty] = useState(false);
  const state = useLoad(async (d, uid) => loadProfile(d, uid, todayLocal()));
  const fresh = state.data?.fresh.length ?? 0;
  useEffect(() => { if (fresh > 0) { setParty(true); const id = setTimeout(() => setParty(false), 3500); return () => clearTimeout(id); } return undefined; }, [fresh]);
  const names = w.badges as Record<string, string>;
  const descs = w.badgesDesc as Record<string, string>;
  return (
    <Page title={w.badgesTitle} subtitle={w.badgesIntro}>
      <Confetti active={party} />
      <Body state={state}>
        {(p) => {
          const got = new Set(p.earned.map((e) => e.code));
          return (
            <View style={styles.col}>
              {got.size === 0 ? <Note text={w.badgesNone} /> : null}
              {BADGES.map((b) => (
                <Card key={b.code} accessibilityLabel={`${names[b.code]} : ${got.has(b.code) ? w.badgeEarned : w.badgeLocked}`}>
                  <View style={styles.row}>
                    <IconTile icon={(got.has(b.code) ? b.icon : 'lock-closed-outline') as never} tone={got.has(b.code) ? 'success' : 'primary'} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.strong}>{names[b.code]}</Text>
                      <Text style={styles.small}>{descs[b.code]}</Text>
                    </View>
                    <Pill label={got.has(b.code) ? w.badgeEarned : w.badgeLocked} tone={got.has(b.code) ? 'success' : 'warning'} />
                  </View>
                </Card>
              ))}
            </View>
          );
        }}
      </Body>
    </Page>
  );
}
