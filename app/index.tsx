import { Redirect } from 'expo-router';
import { useApp } from '../state/AppContext';
import { crumb } from '../db/crumb';

export default function Index() {
  const { onboarded } = useApp();
  crumb('index:redirect');
  return <Redirect href={onboarded ? '/home' : '/welcome'} />;
}
