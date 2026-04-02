import { Tabs } from 'expo-router';
import { Text, StyleSheet, Platform } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#0D1117', elevation: 0, shadowOpacity: 0 },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700', fontSize: 18 },
        tabBarStyle: {
          backgroundColor: '#0D1117',
          borderTopColor: '#1E272E',
          borderTopWidth: 1,
          height: Platform.OS === 'web' ? 56 : 60,
          paddingBottom: Platform.OS === 'web' ? 4 : 8,
          paddingTop: 4,
        },
        tabBarActiveTintColor: '#6C5CE7',
        tabBarInactiveTintColor: '#636E72',
        tabBarLabelStyle: {
          fontSize: Platform.OS === 'web' ? 10 : 11,
          fontWeight: '600',
        },
        tabBarIconStyle: {
          marginBottom: -2,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <Text style={[styles.icon, { color }]}>{'[ ]'}</Text>,
        }}
      />
      <Tabs.Screen
        name="mining"
        options={{
          title: 'Mining',
          tabBarIcon: ({ color }) => <Text style={[styles.icon, { color }]}>{'<*>'}</Text>,
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: 'Market',
          tabBarIcon: ({ color }) => <Text style={[styles.icon, { color }]}>{'/ \\'}</Text>,
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color }) => <Text style={[styles.icon, { color }]}>{'{ }'}</Text>,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <Text style={[styles.icon, { color }]}>{'(@)'}</Text>,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: { fontSize: 16, fontWeight: '700' },
});
