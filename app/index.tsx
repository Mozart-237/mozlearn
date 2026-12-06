import { Redirect } from 'expo-router';
import { useApp } from '../state/AppContext';

export default function Index() {
  const { onboarded } = useApp();
  return <Redirect href={onboarded ? '/home' : '/welcome'} />;
}
