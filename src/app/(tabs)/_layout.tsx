import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useData } from '@/lib/league';
import { useTheme } from '@/lib/ui';

export default function TabLayout() {
  const c = useTheme(), { data, me } = useData(), { bottom } = useSafeAreaInsets();
  if (!data || !me) return null;
  const waiting = data.rounds.filter((r) => r.attester_id === me.id && r.status === 'pending').length;
  const icon = (name: keyof typeof MaterialCommunityIcons.glyphMap) => ({ tabBarIcon: ({ color, size }: { color: any; size: number }) => <MaterialCommunityIcons name={name} color={color} size={size} /> });
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.go, tabBarInactiveTintColor: c.mute, tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line, height: 64 + bottom, paddingTop: 4, paddingBottom: bottom + 4 }, tabBarLabelStyle: { fontSize: 12, lineHeight: 17, fontWeight: '600' } }}>
      <Tabs.Screen name="index" options={{ title: 'Standings', ...icon('trophy-outline') }} />
      <Tabs.Screen name="score" options={{ title: 'Score', tabBarBadge: waiting || undefined, ...icon('golf') }} />
      <Tabs.Screen name="news" options={{ title: 'News', ...icon('bullhorn-outline') }} />
      <Tabs.Screen name="me" options={{ title: 'Me', ...icon('account-outline') }} />
      <Tabs.Protected guard={me.is_commissioner}><Tabs.Screen name="admin" options={{ title: 'Admin', tabBarBadge: data.requests.length || undefined, ...icon('cog-outline') }} /></Tabs.Protected>
    </Tabs>
  );
}
