import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import Input from '../../components/ui/Input';
import { ListItem, Skeleton } from '../../components/ui/Display';
import { useApp } from '../../state/AppContext';
import { listCountries, type CountryItem } from '../../db/repositories';
import { normalizeText } from '../../features/scoring/grading';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function CountryScreen() {
  const { t, lang, db, updateDraft } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<CountryItem[] | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!db) return;
    let off = false;
    listCountries(db, lang)
      .then((rows) => {
        if (!off) setItems(rows);
      })
      .catch(() => {
        if (!off) setItems([]);
      });
    return () => {
      off = true;
    };
  }, [db, lang]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const needle = normalizeText(query);
    return needle ? items.filter((c) => normalizeText(c.name).includes(needle)) : items;
  }, [items, query]);

  return (
    <Screen>
      <ScreenHeader
        title={t.onboarding.chooseCountry}
        onBack={() => router.back()}
        backLabel={t.common.back}
      />
      <Input
        placeholder={t.common.search}
        icon="search-outline"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />

      {items === null ? (
        <View>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={72} radiusSize={16} style={{ marginBottom: 10 }} />
          ))}
        </View>
      ) : filtered.length === 0 ? (
        <StateView kind="empty" title={t.states.emptyTitle} />
      ) : (
        filtered.map((country) => (
          <ListItem
            key={country.id}
            title={country.name}
            subtitle={country.isDemo ? t.learn.exampleBadge : undefined}
            icon={(country.isDemo ? 'flask-outline' : 'flag-outline') as IconName}
            onPress={() => {
              updateDraft({ countryId: country.id, examId: null });
              router.push('/exam');
            }}
          />
        ))
      )}
    </Screen>
  );
                           }
