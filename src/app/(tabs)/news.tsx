import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useData } from '@/lib/league';
import { ok, supabase } from '@/lib/supabase';
import { H, Line, M, Screen, T } from '@/lib/ui';

const at = (s: string) => new Date(s).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export default function NewsTab() {
  const { data } = useData(), [log, setLog] = useState<{ id: number; at: string; summary: string }[] | null>(null);
  useFocusEffect(useCallback(() => { let on = true; ok<{ id: number; at: string; summary: string }[]>(supabase.from('change_log').select('id,at,summary').order('id', { ascending: false }).limit(60) as never).then((l) => { if (on) setLog(l); }).catch(() => {}); return () => { on = false; }; }, []));
  return <Screen tab>
    <View><H style={{ marginBottom: 8 }}>Announcements</H>{data.news.map((n) => <Line key={n.id}><T>{n.body}</T><M>{at(n.created_at)}</M></Line>)}{!data.news.length && <T mute>Nothing yet.</T>}</View>
    <View><H>League log</H><M style={{ marginBottom: 8 }}>Attests, corrections and settings changes, visible to everyone.</M>{log?.map((l) => <Line key={l.id}><T>{l.summary}</T><M>{at(l.at)}</M></Line>)}{!log?.length && <T mute>{log ? 'Nothing yet.' : 'Connect to see the log.'}</T>}</View>
  </Screen>;
}
