import React, { useCallback, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { Chip, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { getSetting } from '../../db/settings';
import {
  listAnnaleCountries,
  listAnnales,
  type AnnaleCountry,
  type AnnaleExam,
} from '../../features/content/repository';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

export default function AnnalesScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [countries, setCountries] = useState<AnnaleCountry[] | null>(null);
  const [countryId, setCountryId] = useState<string | null>(null);
  const [exams, setExams] = useState<AnnaleExam[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!db) return;
      let off = false;
      (async () => {
        try {
          setFailed(false);
          const list = await listAnnaleCountries(db, lang);
          if (off) return;
          setCountries(list);
          let id = countryId;
          if (!id || !list.some((c) => c.id === id)) {
            const saved = await getSetting(db, 'selected_country');
            id = list.find((c) => c.id === saved)?.id ?? list[0]?.id ?? null;
            if (off) return;
            setCountryId(id);
          }
          setExams(id ? await listAnnales(db, id, lang) : []);
        } catch {
          if (!off) {
            setFailed(true);
            setExams([]);
          }
        }
      })();
      return () => {
        off = true;
      };
    }, [db, lang, countryId]),
  );

  return (
    <Screen>
      <ScreenHeader title={t.study.annales} subtitle={t.study.annalesIntro} onBack={() => router.back()} backLabel={t.common.back} />

      {countries !== null && countries.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          {countries.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              selected={c.id === countryId}
              onPress={() => {
                setExams(null);
                setCountryId(c.id);
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      {exams === null ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />)
      ) : failed ? (
        <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} />
      ) : exams.length === 0 ? (
        <StateView kind="empty" title={t.study.noAnnales} />
      ) : (
        exams.map((exam) => (
          <React.Fragment key={exam.examId}>
            <SectionTitle>{exam.examName}</SectionTitle>
            {exam.isExample ? <Text style={styles.tag}>{t.catalog.exampleTag}</Text> : null}
            {exam.papers.map((paper) => (
              <ListItem
                key={paper.id}
                title={paper.title}
                subtitle={[
                  String(paper.year),
                  `${paper.questionCount} ${t.study.questions}`,
                  paper.durationMin ? `${paper.durationMin} ${t.study.minutes}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                icon="document-text-outline"
                onPress={() => router.push({ pathname: '/annales/paper', params: { id: paper.id } })}
              />
            ))}
          </React.Fragment>
        ))
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  chips: { marginBottom: spacing.sm },
  tag: { color: colors.info, fontSize: font.caption, fontWeight: '700', marginBottom: spacing.sm },
}));
