import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Input from '../../components/ui/Input';
import { Chip, ListItem, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listExams, type ExamItem } from '../../db/repositories';
import { EXAM_CATEGORIES } from '../../data/seed/exams';
import { pick, type ExamCategory } from '../../data/types';
import { normalizeText } from '../../features/scoring/grading';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function ExamScreen() {
  const { t, lang, db, draft, updateDraft } = useApp();
  const router = useRouter();
  const [exams, setExams] = useState<ExamItem[] | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ExamCategory | null>(null);
  const countryId = draft.countryId;

  useEffect(() => {
    if (!db || !countryId) return;
    let off = false;
    listExams(db, countryId, lang)
      .then((rows) => {
        if (!off) setExams(rows);
      })
      .catch(() => {
        if (!off) setExams([]);
      });
    return () => {
      off = true;
    };
  }, [db, countryId, lang]);

  const presentCategories = useMemo(() => {
    const present = new Set((exams ?? []).map((e) => e.category));
    return EXAM_CATEGORIES.filter((c) => present.has(c.code));
  }, [exams]);

  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    return (exams ?? []).filter(
      (e) =>
        (category === null || e.category === category) &&
        (!needle || normalizeText(e.name).includes(needle)),
    );
  }, [exams, query, category]);

  if (!countryId) return <Redirect href="/country" />;

  return (
    <Screen>
      <ScreenHeader
        title={t.onboarding.chooseExam}
        onBack={() => router.back()}
        backLabel={t.common.back}
      />
      <Input
        placeholder={t.onboarding.searchExam}
        icon="search-outline"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />

      {presentCategories.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 16 }}
        >
          <Chip
            label={t.flow.allCategories}
            selected={category === null}
            onPress={() => setCategory(null)}
          />
          {presentCategories.map((c) => (
            <Chip
              key={c.code}
              label={pick(c.name, lang)}
              icon={c.icon as IconName}
              selected={category === c.code}
              onPress={() => setCategory(c.code)}
            />
          ))}
        </ScrollView>
      ) : null}

      {exams === null ? (
        <View>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />
          ))}
        </View>
      ) : exams.length === 0 ? (
        <StateView
          kind="empty"
          title={t.flow.noExamsTitle}
          body={t.flow.noExamsBody}
          actionLabel={t.flow.useDemo}
          onAction={() => updateDraft({ countryId: 'c_ZZ', examId: null })}
        />
      ) : filtered.length === 0 ? (
        <StateView kind="empty" title={t.states.emptyTitle} />
      ) : (
        filtered.map((exam) => (
          <ListItem
            key={exam.id}
            title={exam.name}
            subtitle={exam.isExample ? t.learn.exampleBadge : undefined}
            icon={'ribbon-outline' as IconName}
            onPress={() => {
              updateDraft({ examId: exam.id });
              router.push('/diagnostic');
            }}
          />
        ))
      )}
    </Screen>
  );
        }
