import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { Chip, ListItem, SectionTitle, Skeleton } from '../../components/ui/Display';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PagesArc } from '../../components/brand/Sun';
import { useApp } from '../../state/AppContext';
import { getSetting } from '../../db/settings';
import { pick, type ExamCategory } from '../../data/types';
import { EXAM_CATEGORIES } from '../../data/seed/exams';
import { normalizeText } from '../../features/scoring/grading';
import {
  listCatalogCountries,
  listCatalogExams,
  loadUpcomingDeadlines,
  type CatalogCountry,
  type CatalogExam,
  type DeadlineItem,
} from '../../features/catalog/repository';
import { daysLabel, phaseLine } from '../../features/catalog/labels';
import { font, spacing } from '../../theme/tokens';
import { makeStyles } from '../../theme/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function CatalogScreen() {
  const { styles } = useStyles();
  const { t, lang, db } = useApp();
  const router = useRouter();
  const [countries, setCountries] = useState<CatalogCountry[] | null>(null);
  const [countryId, setCountryId] = useState<string | null>(null);
  const [exams, setExams] = useState<CatalogExam[] | null>(null);
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([]);
  const [category, setCategory] = useState<ExamCategory | null>(null);
  const [query, setQuery] = useState('');
  const [showOthers, setShowOthers] = useState(false);
  const [otherQuery, setOtherQuery] = useState('');
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!db) return;
      let off = false;
      (async () => {
        try {
          setFailed(false);
          const list = await listCatalogCountries(db, lang);
          if (off) return;
          setCountries(list);
          let id = countryId;
          if (!id) {
            id = (await getSetting(db, 'selected_country')) ?? list.find((c) => c.examCount > 0)?.id ?? null;
            if (off) return;
            setCountryId(id);
          }
          const soon = await loadUpcomingDeadlines(db, lang, 90);
          if (off) return;
          setDeadlines(soon);
          setExams(id ? await listCatalogExams(db, id, lang) : []);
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

  const withExams = (countries ?? []).filter((c) => c.examCount > 0);
  const others = useMemo(() => {
    const needle = normalizeText(otherQuery);
    return (countries ?? [])
      .filter((c) => c.examCount === 0)
      .filter((c) => !needle || normalizeText(c.name).includes(needle))
      .slice(0, 30);
  }, [countries, otherQuery]);

  const categories = useMemo(
    () => EXAM_CATEGORIES.filter((c) => (exams ?? []).some((e) => e.category === c.code)),
    [exams],
  );

  const visible = useMemo(() => {
    const needle = normalizeText(query);
    return (exams ?? []).filter(
      (e) => (!category || e.category === category) && (!needle || normalizeText(e.name).includes(needle)),
    );
  }, [exams, category, query]);

  const chooseCountry = (id: string) => {
    setCountryId(id);
    setExams(null);
    setCategory(null);
    setQuery('');
    setShowOthers(false);
  };

  return (
    <Screen>
      <ScreenHeader title={t.catalog.title} onBack={() => router.back()} backLabel={t.common.back} />
      <View style={{ alignItems: 'center', marginBottom: 8 }}><PagesArc width={240} height={54} /></View>
      <Button label={t.wp_b1.hubExplore} icon="search-outline" variant="secondary" onPress={() => router.push('/catalog/explore')} fullWidth />

      <SectionTitle>{t.catalog.upcomingTitle}</SectionTitle>
      {deadlines.length === 0 ? (
        <Text style={styles.hint}>{t.catalog.noUpcoming}</Text>
      ) : (
        deadlines.slice(0, 4).map((d, i) => (
          <ListItem
            index={i}
            key={`${d.examId}-${d.kind}`}
            title={d.examName}
            subtitle={`${t.catalog.kinds[d.kind]} · ${d.date}`}
            icon="alarm-outline"
            right={<Text style={styles.days}>{daysLabel(t.catalog, d.daysLeft)}</Text>}
            onPress={() => router.push({ pathname: '/catalog/exam', params: { id: d.examId } })}
          />
        ))
      )}

      <SectionTitle>{t.catalog.countryLabel}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {withExams.map((c) => (
          <Chip key={c.id} label={c.name} selected={c.id === countryId} onPress={() => chooseCountry(c.id)} />
        ))}
        <Chip
          label={t.catalog.otherCountries}
          icon="globe-outline"
          selected={showOthers}
          onPress={() => setShowOthers(!showOthers)}
        />
      </ScrollView>

      {showOthers ? (
        <View style={styles.others}>
          <Input
            placeholder={t.common.search}
            icon="search-outline"
            value={otherQuery}
            onChangeText={setOtherQuery}
            autoCorrect={false}
          />
          {others.map((c) => (
            <ListItem key={c.id} title={c.name} icon="flag-outline" onPress={() => chooseCountry(c.id)} />
          ))}
        </View>
      ) : null}

      {exams !== null && exams.length > 0 ? (
        <View style={styles.filters}>
          <Input
            placeholder={t.onboarding.searchExam}
            icon="search-outline"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Chip label={t.flow.allCategories} selected={category === null} onPress={() => setCategory(null)} />
            {categories.map((c) => (
              <Chip
                key={c.code}
                label={pick(c.name, lang)}
                icon={c.icon as IconName}
                selected={category === c.code}
                onPress={() => setCategory(c.code)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.list}>
        {exams === null ? (
          [0, 1, 2].map((i) => <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />)
        ) : failed ? (
          <StateView kind="error" title={t.states.errorTitle} body={t.states.errorBody} />
        ) : exams.length === 0 ? (
          <StateView kind="empty" title={t.catalog.soonTitle} body={t.catalog.soonBody} />
        ) : visible.length === 0 ? (
          <StateView kind="empty" title={t.states.emptyTitle} />
        ) : (
          visible.map((e) => (
            <ListItem
              key={e.id}
              title={e.name}
              subtitle={[
                e.isExample ? t.catalog.exampleTag : !e.verified ? t.catalog.unverifiedTag : null,
                phaseLine(t.catalog, e.phase, e.phaseDate),
              ]
                .filter(Boolean)
                .join(' · ')}
              icon={e.subscribed ? 'notifications' : 'ribbon-outline'}
              onPress={() => router.push({ pathname: '/catalog/exam', params: { id: e.id } })}
            />
          ))
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  hint: { color: colors.muted, fontSize: font.small, lineHeight: 20 },
  days: { color: colors.primary, fontSize: font.small, fontWeight: '700', marginStart: spacing.sm },
  others: { marginTop: spacing.md },
  filters: { marginTop: spacing.lg },
  list: { marginTop: spacing.lg },
}));
