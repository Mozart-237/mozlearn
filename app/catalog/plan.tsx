import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, ProgressBar, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listChoices, loadBases, loadExamRows, loadSelectedExams, setChoice } from '../../features/catalog2/repository';
import { computeBases, examsWithoutBase } from '../../features/catalog2/bases';
import { Body, Page, go, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function PlanScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const state = useLoad(async (d) => {
    const ids = await listChoices(d);
    const rows = (await loadExamRows(d, lang)).filter((r) => ids.includes(r.id));
    const sel = await loadSelectedExams(d, ids);
    return { rows, sel, bases: await loadBases(d, lang) };
  }, [lang]);

  return (
    <Page title={w.planTitle} subtitle={w.planIntro}>
      <Body state={state}>
        {(d) => {
          if (d.rows.length === 0) return <StateView kind="empty" title={w.noChoice} body={w.noChoiceBody} actionLabel={w.goExplore} onAction={() => go(router, '/catalog/explore')} />;
          const weights = computeBases(d.sel);
          const missing = examsWithoutBase(d.sel);
          const names = new Map(d.rows.map((r) => [r.id, r.name]));
          return (
            <View style={styles.col}>
              <SectionTitle>{w.chosenExams}</SectionTitle>
              {d.rows.map((r, i) => (
                <ListItem key={r.id} index={i} title={r.name} icon="school-outline" onPress={() => go(router, `/catalog/sheet?id=${r.id}`)}
                  right={<Button label={w.removeFromPlan} variant="ghost" onPress={async () => { if (db) { await setChoice(db, r.id, false); state.reload(); } }} />} />
              ))}
              <SectionTitle>{w.basesTitle}</SectionTitle>
              {weights.map((b) => {
                const info = d.bases.find((x) => x.code === b.base);
                const basis = b.basis === 'coef' ? w.basisCoef : b.basis === 'indicative' ? w.basisIndicative : w.basisMixed;
                return (
                  <Card key={b.base}>
                    <Text style={styles.strong}>{b.base} · {info?.name ?? ''}  ({Math.round(b.weight * 100)} %)</Text>
                    <ProgressBar value={b.weight} />
                    <Text style={styles.small}>{w.weight} : {basis}</Text>
                    {info?.content ? <Text style={styles.small}>{w.baseContent} : {info.content}</Text> : null}
                    <Text style={styles.small}>{w.usedBy} : {b.examIds.map((id) => names.get(id) ?? id).join(', ')}</Text>
                  </Card>
                );
              })}
              {missing.length > 0 && <Text style={styles.small}>{w.withoutBase} : {missing.map((id) => names.get(id) ?? id).join(', ')}</Text>}
              <Text style={styles.small}>{w.indicativeNote}</Text>
              <Button label={w.hubCompare} variant="secondary" onPress={() => go(router, '/catalog/compare')} />
            </View>
          );
        }}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
}));
