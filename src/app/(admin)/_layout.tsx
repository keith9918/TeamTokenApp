import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0D1117' },
        headerTintColor: '#FFFFFF',
        contentStyle: { backgroundColor: '#0D1117' },
      }}
    />
  );
}
