import React from 'react';
import { Linking, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import { Card, ListItem, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listChoices, loadSheet2, setChoice, setExamAlert, type Sheet2 } from '../../features/catalog2/repository';
import { stars } from '../../features/catalog2/filters';
import { Body, Page, fmtDate, go, useLoad } from '../../features/catalog2/ui';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function SheetScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const w = t.wp_b1;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useLoad(async (d) => {
    const sheet = id ? await loadSheet2(d, id, lang) : null;
    return { sheet, chosen: id ? (await listChoices(d)).includes(id) : false };
  }, [id, lang]);

  const body = (s: Sheet2, chosen: boolean) => {
    const row = s.row;
    const sub = `${stars(row.pop)} · ${w.examKinds[s.kind]} · ${s.org}`;
    const nav = (p: string) => go(router, `${p}?id=${row.id}`);
    return (
      <View style={styles.col}>
        <Text style={styles.sub}>{sub}</Text>
        <View style={styles.pills}>
          <Pill label={w.reliability[row.rel]} tone={row.rel === 'confirmed' ? 'success' : 'warning'} />
          {!row.verified && <Pill label={w.toConfirm} tone="warning" />}
          {row.isExample && <Pill label="[Exemple]" tone="brand" />}
        </View>
        {!row.verified && <Text style={styles.warn}>{w.unverified}</Text>}
        {s.description ? <Text style={styles.body}>{s.description}</Text> : null}
        <Card>
          <Text style={styles.kv}>{w.levelRequired} : {s.levelText || w.notProvided}</Text>
          <Text style={styles.kv}>{w.zone} : {s.zoneText || w.notProvided}</Text>
          <Text style={styles.kv}>{w.whereSit} : {s.sitMode ? (w.sitModes as Record<string, string>)[s.sitMode] ?? s.sitMode : w.notProvided}</Text>
          <Text style={styles.kv}>{w.eligibleCountries} : {(w.scopes as Record<string, string>)[row.scope] ?? row.scope}{row.eligibleIso.length ? ` (${row.eligibleIso.join(', ')})` : ''}</Text>
          {s.families.length > 0 && <Text style={styles.kv}>{w.families} : {s.families.map((f) => `${f.code} ${f.name}`).join(' · ')}</Text>}
          {s.bases.length > 0 && <Text style={styles.kv}>{w.bases} : {s.bases.join(', ')}</Text>}
          <Text style={styles.kv}>{w.fees} : {s.fees.length ? s.fees.map((f) => `${f.amount} ${f.currency} (${f.year})`).join(' · ') : w.noFees}</Text>
        </Card>

        <SectionTitle>{w.calendarTitle}</SectionTitle>
        {s.events.length === 0 ? <Text style={styles.body}>{s.calText || w.notProvided}</Text> : s.events.map((e) => (
          <ListItem key={e.id} title={`${w.eventKinds[e.kind]} · ${fmtDate(e.start, lang)}${e.end ? ` → ${fmtDate(e.end, lang)}` : ''}`}
            subtitle={e.estimate ? `${w.reliability.estimate} · ${w.toConfirm}` : w.reliability[e.reliability]} icon="calendar-outline" />
        ))}
        {s.estText ? <Text style={styles.small}>{w.estimate2027} : {s.estText}</Text> : null}
        <Text style={styles.small}>{w.reliabilityHelp}</Text>

        <SectionTitle>{w.papers}</SectionTitle>
        {s.papers.length === 0 ? <Text style={styles.body}>{s.papersText || w.noPapers}</Text> : (
          <>
            {s.papers.map((p) => (
              <Card key={p.id}>
                <Text style={styles.strong}>{p.name}</Text>
                <Text style={styles.kv}>
                  {w.coefficient} {p.coef}{p.durationMin ? ` · ${p.durationMin} ${w.minutes}` : ''}{p.questions ? ` · ${p.questions} ${w.questions}` : ''}
                </Text>
                <Text style={styles.kv}>{p.scaleKnown ? `${w.scale} : /${p.maxScore}` : w.scaleUnknown}{p.scaleKnown ? ` · ${w.negative} : ${p.negative ? p.negative : w.none}` : ''}</Text>
                {p.eliminatory && <Pill label={w.eliminatory} tone="danger" />}
                {p.rule && (
                  <Text style={styles.small}>
                    {p.rule.kind === 'filter' ? w.ruleFilter : w.ruleEliminatory} {p.rule.threshold}{p.rule.scale ? ` ${w.ruleOutOf} ${p.rule.scale}` : ''}
                    {p.rule.weight ? ` · ${w.ruleWeight} ${Math.round(p.rule.weight * 100)} %` : ''}{p.rule.note ? ` · ${p.rule.note}` : ''}
                  </Text>
                )}
              </Card>
            ))}
            <Text style={styles.small}>{w.totalCoef} : {s.papers.reduce((a, p) => a + p.coef, 0)}</Text>
          </>
        )}

        <SectionTitle>{w.conditions}</SectionTitle>
        {s.conditions.length === 0 ? <Text style={styles.body}>{w.noConditions}</Text> : s.conditions.map((c, i) => <Text key={i} style={styles.body}>• {c}</Text>)}
        {s.documents.length > 0 && <><SectionTitle>{w.documents}</SectionTitle>{s.documents.map((c, i) => <Text key={i} style={styles.body}>• {c}</Text>)}</>}

        {s.stats.length > 0 && (
          <>
            <SectionTitle>{w.stats}</SectionTitle>
            {s.stats.map((x, i) => (
              <Text key={i} style={styles.body}>
                • {(w.metrics as Record<string, string>)[x.metric] ?? x.metric} : {x.approx ? `${w.approx} ` : ''}{x.value}{x.max ? `–${x.max}` : ''}{x.year ? ` (${x.year})` : ''}{x.note ? ` · ${x.note}` : ''}
              </Text>
            ))}
          </>
        )}
        {s.schools.length > 0 && (
          <>
            <SectionTitle>{w.schools}</SectionTitle>
            {s.schools.map((x) => <ListItem key={x.code} title={x.name} subtitle={[x.city, x.recruits ? `${w.recruits} ${x.recruits}` : null].filter(Boolean).join(' · ')} icon="business-outline" />)}
          </>
        )}
        {s.notes.length > 0 && (
          <>
            <SectionTitle>{w.notesTitle}</SectionTitle>
            {s.notes.map((n, i) => <Text key={i} style={styles.body}>• {(w.noteKinds as Record<string, string>)[n.kind] ?? n.kind} : {n.text}</Text>)}
          </>
        )}
        {s.changelog.length > 0 && (
          <>
            <SectionTitle>{w.changelog}</SectionTitle>
            {s.changelog.map((c, i) => <Text key={i} style={styles.body}>• {c.year} : {c.text}</Text>)}
          </>
        )}

        <SectionTitle>{w.sources}</SectionTitle>
        <Text style={styles.small}>{w.sourceLabel} : {s.sourceLabel}{s.lastChecked ? ` · ${w.checkedOn} ${s.lastChecked}` : ''}</Text>
        {s.sources.map((x, i) => <Text key={i} style={styles.body}>• {x.label}{x.domain ? ` (${x.domain})` : ''}</Text>)}
        <Text style={styles.warn}>{w.neverPay}</Text>
        {s.note ? <Text style={styles.small}>{s.note}</Text> : null}

        <View style={styles.actions}>
          {s.officialSite && <Button label={w.openSite} variant="secondary" icon="open-outline" onPress={() => Linking.openURL(s.officialSite as string).catch(() => {})} />}
          {s.seeAlso && <Button label={`${w.seeAlso} : ${s.seeAlso.name}`} variant="ghost" onPress={() => go(router, `/catalog/sheet?id=${s.seeAlso!.id}`)} />}
          <Button label={chosen ? w.removeFromPlan : w.addToPlan} variant={chosen ? 'secondary' : 'primary'} icon="bookmark-outline"
            onPress={async () => { if (db) { await setChoice(db, row.id, !chosen); state.reload(); } }} />
          <Button label={row.subscribed ? w.actionUnfollow : w.actionFollow} variant="secondary" icon="notifications-outline"
            onPress={async () => { if (db) { try { await setExamAlert(db, row.id, !row.subscribed); } catch { /* profil manquant */ } state.reload(); } }} />
          {s.programCount > 0 && <Button label={w.actionProgram} variant="secondary" onPress={() => nav('/catalog/program')} />}
          {(s.docCount > 0 || s.methodCount > 0) && <Button label={w.actionDocs} variant="secondary" onPress={() => nav('/catalog/prep')} />}
          <Button label={w.actionDayJ} variant="secondary" onPress={() => nav('/catalog/dayj')} />
          <Button label={w.actionEligibility} variant="secondary" onPress={() => nav('/catalog/eligibility')} />
          <Button label={w.actionReport} variant="ghost" icon="flag-outline" onPress={() => nav('/catalog/report')} />
        </View>
      </View>
    );
  };

  return (
    <Page title={w.sheetTitle}>
      <Body state={state}>
        {(d) => d.sheet ? body(d.sheet, d.chosen) : <StateView kind="empty" title={w.notFound} actionLabel={w.back} onAction={() => router.back()} />}
      </Body>
    </Page>
  );
}

const useStyles = makeStyles((colors) => ({
  col: { gap: spacing.sm },
  sub: { color: colors.muted, fontSize: font.body },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  kv: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  strong: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  small: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  warn: { color: colors.warning, fontSize: font.small, lineHeight: 20, fontWeight: '600' },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
}));
