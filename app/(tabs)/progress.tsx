import React from 'react';
import { Screen, ScreenHeader, StateView } from '../../components/ui/Layout';
import { useApp } from '../../state/AppContext';

export default function ProgressTab() {
  const { t } = useApp();

  return (
    <Screen tabs>
      <ScreenHeader title={t.progress.title} />
      <StateView kind="empty" title={t.progress.overview} body={t.progress.noData} />
    </Screen>
  );
}
