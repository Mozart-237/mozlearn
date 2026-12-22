import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Card, SectionTitle } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { CONTACT_STATUSES, contactsDue } from '../../features/postexam2/logic';
import { RecordManager, dash } from '../../features/postexam2/records';
import { MockMentorTransport, validateMentorRequest } from '../../features/postexam2/transport';
import { newId } from '../../db/helpers';
import { Banner, Page, todayLocal, useStyles } from '../../features/postexam2/ui';

function MentorForm() {
  const { styles } = useStyles();
  const { t } = useApp();
  const w = t.wp_b2;
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  return (
    <Card>
      <SectionTitle>{w.mentorTitle}</SectionTitle>
      <Banner text={w.mentorSimulation} />
      <Input label={w.mentorTopic} value={topic} onChangeText={(v) => { setTopic(v); setSent(false); }} />
      <Input label={w.mentorMessage} value={message} multiline onChangeText={(v) => { setMessage(v); setSent(false); }} error={err ?? undefined} />
      <Button label={w.mentorSend} icon="send-outline" onPress={async () => {
        const e = validateMentorRequest({ topic, message });
        if (e) { setErr(e === 'topic' ? w.fieldRequired : w.mentorShort); return; }
        setErr(null);
        await new MockMentorTransport().request({ id: newId('mr'), topic, school: null, message });
        setSent(true);
      }} />
      {sent ? <Text style={styles.warn}>{w.mentorQueued}</Text> : null}
    </Card>
  );
}

export default function Alumni() {
  const { t } = useApp();
  const { styles } = useStyles();
  const w = t.wp_b2;
  const st = w.contactStatus as Record<string, string>;
  return (
    <Page title={w.alumniTitle} subtitle={w.alumniIntro}>
      <Banner text={w.alumniPrivacy} />
      <MentorForm />
      <SectionTitle>{w.contactsTitle}</SectionTitle>
      <RecordManager cfg={{
        table: 'b2_contacts', order: 'IFNULL(next_contact, \'9999\'), name COLLATE NOCASE',
        fields: [
          { key: 'name', label: w.fName, required: true }, { key: 'school', label: w.fSchool }, { key: 'role', label: w.fRole },
          { key: 'channel', label: w.fChannel },
          { key: 'status', label: w.fStatus, type: 'choice', options: CONTACT_STATUSES, labels: st },
          { key: 'next_contact', label: w.nextContact, type: 'date' }, { key: 'note', label: w.fNote, type: 'multiline' },
        ],
        defaults: { status: 'to_contact' },
        title: (r) => String(r.name),
        subtitle: (r) => `${dash(r.school, w.notProvided)} · ${dash(r.role, w.notProvided)} · ${w.nextContact}: ${dash(r.next_contact, w.notProvided)}`,
        pill: (r) => ({ label: st[String(r.status)] ?? String(r.status), tone: r.status === 'mentor' ? 'success' : 'primary' }),
        emptyTitle: w.contactsEmpty, emptyBody: w.contactsEmptyBody, addLabel: w.contactAdd, formTitle: w.contactAdd,
        header: (rows) => { const n = contactsDue(rows as { next_contact?: string | null; status: string }[], todayLocal()); return n ? <Text style={styles.warn}>{w.contactsDue} : {n}</Text> : null; },
      }} />
    </Page>
  );
}
