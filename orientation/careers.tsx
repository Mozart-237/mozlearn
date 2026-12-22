import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Input from '../../components/ui/Input';
import { Card, Pill, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { filterCareers } from '../../features/orientation/logic';
import { loadCareers } from '../../features/orientation/repository';
import { RecordManager, dash } from '../../features/postexam2/records';
import { Banner, Page, useLoad, useStyles } from '../../features/postexam2/ui';

export default function Careers() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const ex = w.exCareers as Record<string, { title: string; desc: string }>;
  const state = useLoad(async (d, uid) => (await loadCareers(d, uid)).filter((r) => r.example === 1));
  const examples = (state.data ?? []).map((r) => ({ id: r.id, title: ex[String(r.tpl_key)]?.title ?? String(r.title), description: ex[String(r.tpl_key)]?.desc ?? null, country: null as string | null, field: null as string | null }));
  const shown = filterCareers(examples, q, country);
  const nc = w.notProvided;
  return (
    <Page title={w.careersTitle} subtitle={w.careersIntro}>
      <Banner text={w.careersHonesty} />
      <Input label={w.search} value={q} onChangeText={setQ} icon="search-outline" />
      <Input label={w.countryFilter} value={country} onChangeText={setCountry} />
      <SectionTitle>{w.examplesTitle}</SectionTitle>
      <View style={styles.col}>
        {shown.map((c) => (
          <Card key={c.id}>
            <Pill label={w.example} tone="warning" />
            <Text style={styles.strong}>{c.title}</Text>
            <Text style={styles.body}>{c.description}</Text>
            <Text style={styles.small}>{w.outlook}: {nc} · {w.salary}: {nc} · {w.countryLabel}: {nc}</Text>
          </Card>
        ))}
        {shown.length === 0 && state.data ? <Text style={styles.small}>{w.empty}</Text> : null}
      </View>
      <SectionTitle>{w.myCareers}</SectionTitle>
      <RecordManager cfg={{
        table: 'b2_careers', order: 'title COLLATE NOCASE',
        where: q.trim() || country.trim() ? '(title LIKE ? OR field LIKE ? OR description LIKE ?) AND IFNULL(country, \'\') LIKE ?' : '',
        params: q.trim() || country.trim() ? [`%${q.trim()}%`, `%${q.trim()}%`, `%${q.trim()}%`, `%${country.trim()}%`] : [],
        fields: [
          { key: 'title', label: w.fTitle, required: true }, { key: 'field', label: w.fField }, { key: 'country', label: w.countryLabel },
          { key: 'description', label: w.fDescription, type: 'multiline' }, { key: 'outlook', label: w.outlook, type: 'multiline' },
          { key: 'salary_note', label: w.salary }, { key: 'source', label: w.fSource },
        ],
        title: (r) => String(r.title),
        subtitle: (r) => `${dash(r.field, nc)} · ${w.countryLabel}: ${dash(r.country, nc)} · ${w.salary}: ${dash(r.salary_note, nc)} · ${w.fSource}: ${dash(r.source, nc)}`,
        emptyTitle: w.noCareers, emptyBody: w.noCareersBody, addLabel: w.addCareer, formTitle: w.addCareer,
      }} />
    </Page>
  );
}
