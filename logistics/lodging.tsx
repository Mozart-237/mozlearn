import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { RecordManager, dash } from '../../features/postexam2/records';
import { LODGING_KINDS, LODGING_STATUSES } from '../../features/logistics/logic';
import { MockLodgingPartnerTransport, type PartnerSearch } from '../../features/logistics/transport';
import { Banner, Page, useStyles } from '../../features/postexam2/ui';

function Partners() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const [center, setCenter] = useState('');
  const [res, setRes] = useState<PartnerSearch | null>(null);
  return (
    <Card>
      <Text style={styles.strong}>{w.partnersTitle}</Text>
      <Banner text={w.partnersSimulation} />
      <Input label={w.fCenter} value={center} onChangeText={(v) => { setCenter(v); setRes(null); }} />
      <Button label={w.partnersSearch} icon="search-outline" disabled={!center.trim()} onPress={async () => setRes(await new MockLodgingPartnerTransport().search(center))} />
      {res ? <Text style={styles.warn}>{res.offers.length ? '' : w.partnersNone}</Text> : null}
    </Card>
  );
}

export default function Lodging() {
  const { t } = useApp();
  const w = t.wp_b2;
  const kinds = w.lodgingKinds as Record<string, string>;
  const sts = w.lodgingStatus as Record<string, string>;
  return (
    <Page title={w.lodgingTitle} subtitle={w.lodgingIntro}>
      <Banner text={w.lodgingSafety} />
      <Partners />
      <RecordManager cfg={{
        table: 'b2_lodging', order: 'created_at DESC',
        fields: [
          { key: 'name', label: w.fTitle, required: true },
          { key: 'kind', label: w.fKind, type: 'choice', options: LODGING_KINDS, labels: kinds },
          { key: 'distance_note', label: w.distanceNote }, { key: 'price_note', label: w.priceNote }, { key: 'contact', label: w.fContact },
          { key: 'status', label: w.fStatus, type: 'choice', options: LODGING_STATUSES, labels: sts },
          { key: 'note', label: w.fNote, type: 'multiline' },
        ],
        defaults: { kind: 'family', status: 'idea' },
        title: (r) => String(r.name),
        subtitle: (r) => `${kinds[String(r.kind)] ?? r.kind} · ${w.distanceNote}: ${dash(r.distance_note, w.notProvided)} · ${w.priceNote}: ${dash(r.price_note, w.notProvided)}`,
        pill: (r) => ({ label: sts[String(r.status)] ?? String(r.status), tone: r.status === 'booked' ? 'success' : 'primary' }),
        emptyTitle: w.lodgingEmpty, emptyBody: w.lodgingEmptyBody, addLabel: w.lodgingAdd, formTitle: w.lodgingAdd,
      }} />
    </Page>
  );
}
