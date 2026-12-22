import React from 'react';
import { useRouter } from 'expo-router';
import { ListItem, SectionTitle } from './Display';
import { useApp } from '../../state/AppContext';
import { hubEntries } from '../../features/hub/registry';
import type { HubEntry, HubPlacement } from '../../features/hub/types';

/** Affiche les entrées enregistrées par les modules pour un emplacement ; `grouped` ajoute un titre par lot. */
export function HubList({ placement, grouped = false, startIndex = 0 }: { placement: HubPlacement; grouped?: boolean; startIndex?: number }) {
  const { t } = useApp();
  const router = useRouter();
  const entries = hubEntries(placement);
  const render = (e: HubEntry, i: number) => (
    <ListItem
      key={e.id}
      index={startIndex + i}
      title={e.title(t)}
      subtitle={e.subtitle?.(t)}
      icon={e.icon as never}
      tone={e.tone}
      onPress={() => router.push(e.route as never)}
    />
  );
  if (!grouped) return <>{entries.map(render)}</>;
  const groups: { key: string; items: HubEntry[] }[] = [];
  for (const e of entries) {
    const key = e.id.split('.')[0];
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(e); else groups.push({ key, items: [e] });
  }
  return (
    <>
      {groups.map((g) => (
        <React.Fragment key={g.key}>
          <SectionTitle>{t.hubGroups[g.key] ?? g.key}</SectionTitle>
          {g.items.map(render)}
        </React.Fragment>
      ))}
    </>
  );
}
