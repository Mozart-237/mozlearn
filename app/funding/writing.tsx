import React from 'react';
import { Text, View } from 'react-native';
import Button from '../../components/ui/Button';
import { Card, Pill } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { DOC_KINDS, buildSkeleton, checkDoc, readyToSend } from '../../features/funding/logic';
import { RecordManager } from '../../features/postexam2/records';
import { saveRow } from '../../features/postexam2/store';
import { Banner, Page, useStyles } from '../../features/postexam2/ui';

export default function Writing() {
  const { styles } = useStyles();
  const { t, db } = useApp();
  const w = t.wp_b2;
  const kinds = w.docKinds as Record<string, string>;
  return (
    <Page title={w.writingTitle} subtitle={w.writingIntro}>
      <Banner text={w.writingHonesty} />
      <RecordManager cfg={{
        table: 'b2_docs', order: 'updated_at DESC',
        fields: [
          { key: 'kind', label: w.fKind, type: 'choice', options: DOC_KINDS, labels: kinds },
          { key: 'title', label: w.fTitle, required: true },
          { key: 'content', label: w.fContent, type: 'multiline' },
          { key: 'max_words', label: w.maxWords, type: 'int' },
        ],
        defaults: { kind: 'letter' },
        title: (r) => `${kinds[String(r.kind)] ?? r.kind} · ${r.title}`,
        subtitle: (r) => `${checkDoc(String(r.content ?? ''), r.max_words as number | null).words} ${w.words}`,
        emptyTitle: w.docsEmpty, emptyBody: w.docsEmptyBody, addLabel: w.docAdd, formTitle: w.docAdd,
        header: (_rows, uid, reload) => (
          <Card>
            <Text style={styles.strong}>{w.templates}</Text>
            <View style={styles.col}>
              <Button label={w.tplLetter} variant="secondary" icon="document-text-outline" onPress={() => { if (db) saveRow(db, 'b2_docs', uid, { kind: 'letter', title: w.tplLetterTitle, content: buildSkeleton(w.letterTpl as string[]) }).then(reload).catch(() => {}); }} />
              <Button label={w.tplCv} variant="secondary" icon="person-outline" onPress={() => { if (db) saveRow(db, 'b2_docs', uid, { kind: 'cv', title: w.tplCvTitle, content: buildSkeleton(w.cvTpl as string[]) }).then(reload).catch(() => {}); }} />
            </View>
          </Card>
        ),
        rowExtra: (r) => {
          const c = checkDoc(String(r.content ?? ''), r.max_words as number | null);
          return (
            <View style={styles.wrap}>
              <Pill label={`${c.words} ${w.words}`} />
              {c.placeholders.length ? <Pill label={`${c.placeholders.length} ${w.placeholdersLeft}`} tone="warning" /> : null}
              {c.overBy ? <Pill label={`+${c.overBy} ${w.words}`} tone="danger" /> : null}
              {readyToSend(c) ? <Pill label={w.readyToSend} tone="success" /> : null}
            </View>
          );
        },
      }} />
      <Text style={styles.small}>{w.writingNoAi}</Text>
    </Page>
  );
}
