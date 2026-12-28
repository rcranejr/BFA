import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { countingIds, live, plural, showIndex } from '@/lib/golf';
import { useData } from '@/lib/league';
import { Strip } from '@/lib/Strip';
import { H, H2, Line, M, Row, Screen, T, Totals } from '@/lib/ui';

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>(), { data } = useData(), router = useRouter();
  const m = data.members.find((x) => x.id === id), s = data.season, st = data.standings.find((x) => x.member_id === id);
  if (!m) return <Screen><T>Member not found.</T></Screen>;
  const rounds = data.rounds.filter((r) => r.member_id === id && live(r)).sort((a, b) => b.week - a.week), counts = s ? countingIds(rounds, s) : new Set<string>(), att = rounds.filter((r) => r.status === 'attested');
  return <Screen><Stack.Screen options={{ title: m.name }} />
    <View><H>{m.name}</H><M>{data.brackets.find((b) => b.id === data.inBracket[id])?.name ?? 'No bracket'}. GHIN: {m.ghin ?? 'not entered'}.</M></View>
    <Totals items={[['Index', showIndex(m.handicap_index)], ['Avg net', st?.net_average == null ? '–' : Number(st.net_average).toFixed(2)], ['Low net', att.length ? Math.min(...att.map((r) => r.net)) : '–']]} />
    {st && <View style={{ gap: 8 }}><H2>{st.disqualified ? `Disqualified, ${plural(st.short_by, 'round')} short` : `${st.place ? `Rank ${st.place}. ` : ''}${st.qualified ? 'Qualified' : `Needs ${plural(st.short_by, 'more round')}`}`}</H2><Strip member={id} /></View>}
    <View><H2 style={{ marginBottom: 8 }}>Rounds</H2>{rounds.map((r) => <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push(`/round/${r.id}`)}><Line><Row style={{ justifyContent: 'space-between' }}><View><T bold>Week {r.week}</T><M>{r.status === 'pending' ? 'Waiting on' : 'Attested by'} {data.members.find((x) => x.id === r.attester_id)?.name}{r.status === 'attested' ? (counts.has(r.id) ? ', counts' : ', dropped') : ''}</M></View><T bold>{r.net} net, {r.gross} gross</T></Row></Line></Pressable>)}{!rounds.length && <T mute>No rounds yet.</T>}</View>
  </Screen>;
}
