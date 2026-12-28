import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LeagueProvider, useLeague } from '@/lib/league';
import { HEAD, useTheme } from '@/lib/ui';

SplashScreen.preventAutoHideAsync();

function Nav() {
  const { phase, me } = useLeague(), c = useTheme();
  useEffect(() => { if (phase !== 'loading') SplashScreen.hideAsync(); }, [phase]);
  if (phase === 'loading') return null;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: c.board }, headerTintColor: '#fff', headerTitleStyle: { fontFamily: HEAD, fontSize: 22 }, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Protected guard={phase !== 'ready'}><Stack.Screen name="sign-in" options={{ headerShown: false }} /></Stack.Protected>
      <Stack.Protected guard={phase === 'ready'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="player/[id]" options={{ title: 'Player' }} />
        <Stack.Screen name="round/[id]" options={{ title: 'Round' }} />
      </Stack.Protected>
      <Stack.Protected guard={phase === 'ready' && !!me?.is_commissioner}>
        <Stack.Screen name="admin/season" options={{ title: 'Season' }} />
        <Stack.Screen name="admin/members" options={{ title: 'Members' }} />
        <Stack.Screen name="admin/member" options={{ title: 'Member' }} />
        <Stack.Screen name="admin/brackets" options={{ title: 'Brackets' }} />
        <Stack.Screen name="admin/courses" options={{ title: 'Courses' }} />
        <Stack.Screen name="admin/course" options={{ title: 'Course' }} />
        <Stack.Screen name="admin/scores" options={{ title: 'Scores' }} />
        <Stack.Screen name="admin/post" options={{ title: 'Post for a player' }} />
        <Stack.Screen name="admin/news" options={{ title: 'Announcements' }} />
      </Stack.Protected>
    </Stack>
  );
}
export default function Root() {
  const [loaded, error] = useFonts({ BarlowCondensed_700Bold });
  if (!loaded && !error) return null;
  return <SafeAreaProvider><StatusBar style="light" /><LeagueProvider><Nav /></LeagueProvider></SafeAreaProvider>;
}
