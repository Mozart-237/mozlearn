import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '../../components/ui/Layout';
import { CardGrid } from '../../components/ui/Tiles';
import { useApp } from '../../state/AppContext';
import { entriesOfGroup, GROUP_STYLE } from '../../features/hub/categories';

// Liste des fonctions d'un groupe du menu « Tout MozLearn »
export default function HubGroup() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const { t } = useApp();
  const router = useRouter();
  const key = String(group ?? '');
  const entries = entriesOfGroup(key);
  const style = GROUP_STYLE[key];

  return (
    <Screen>
      <ScreenHeader title={t.hubGroups[key] ?? key} onBack={() => router.back()} backLabel={t.common.back} />
      <CardGrid
        items={entries.map((e) => ({
          key: e.id,
          label: e.title(t),
          sub: e.subtitle?.(t),
          icon: e.icon,
          tone: e.tone ?? style?.tone ?? 'primary',
          onPress: () => router.push(e.route as never),
        }))}
      />
    </Screen>
  );
}
