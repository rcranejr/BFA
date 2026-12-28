import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { plural, Standing, today, weekOf } from '@/lib/golf';
import { useData } from '@/lib/league';
import { Strip } from '@/lib/Strip';
import { Chips, H, H2, Line, M, Row, Screen, T, useTheme } from '@/lib/ui';

function Key() {
  const c = useTheme();
  return <Row style={{ flexWrap: 'wrap', gap: 12 }}>{([['Counts', c.count], ['Dropped', c.drop], ['Awaiting attest', c.flag], ['Not played', 'transparent']] as const).map(([t, b]) => <Row key={t} style={{ gap: 5 }}><View style={{ width: 12, height: 12, borderRadius: 2, borderWidth: 1, borderColor: b === 'transparent' ? c.line : b, backgroundColor: b }} /><M>{t}</M></Row>)}</Row>;
}
export default function Standings() {
  const { data } = useData(), c = useTheme(), router = useRouter(), [br, setBr] = useState('all'), s = data.season;
  const wk = s ? Math.min(Math.max(weekOf(s, today(data.league.timezone)), 0), s.weeks) : 0;
  const week = data.rounds.filter((r) => r.week === wk && r.status === 'attested'), low = Math.min(...week.map((r) => r.net));
  const name = (id: string) => data.members.find((m) => m.id === id)?.name ?? 'Former member';
  const top = (
    <View>
      <View style={{ backgroundColor: c.board, padding: 16, paddingBottom: 20, gap: 14 }}>
        <View><T head size={42} color="#fff">{data.league.name} league</T><T size={15} color="#c4dacd">{s ? `${s.name}. ${s.status === 'complete' ? 'Season complete' : wk ? `Week ${wk} of ${s.weeks}` : 'Starts soon'}` : 'No season yet'}</T></View>
        {week.length > 0 && <Row style={{ gap: 14 }}><View style={{ backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 14, paddingVertical: 4 }}><T head size={44} color="#c4122f">{low}</T></View><View style={{ flex: 1 }}><T bold size={18} color="#fff">{week.filter((r) => r.net === low).map((r) => name(r.member_id)).join(', ')}</T><T size={15} color="#c4dacd">Low net round, week {wk}</T></View></Row>}
      </View>
      {data.news[0] && <Pressable accessibilityRole="button" onPress={() => router.navigate('/news')} style={{ backgroundColor: c.flag, padding: 14, paddingHorizontal: 16 }}><T bold color="#10241b" numberOfLines={3}>{data.news[0].body}</T></Pressable>}
    </View>);
  if (!s) return <Screen tab top={top}><H>Season standings</H><T>Standings appear here once the commissioner starts a season.</T></Screen>;
  const cur = data.brackets.some((b) => b.id === br) ? br : 'all';
  const list = data.standings.filter((x) => cur === 'all' || x.bracket_id === cur);
  const on = list.filter((x) => !x.disqualified), out = list.filter((x) => x.disqualified);
  const place = (x: Standing) => (x.net_average === null || x.disqualified || !x.counting ? '–' : cur === 'all' ? x.place : 1 + on.filter((y) => y.counting && x.net_total! * y.counting > y.net_total! * x.counting).length);
  const row = (x: Standing) => (
    <Pressable key={x.member_id} accessibilityRole="button" onPress={() => router.push(`/player/${x.member_id}`)}>
      <Line style={{ gap: 6 }}><Row><T head size={26} mute={x.disqualified} style={{ width: 32 }}>{place(x)}</T>
        <View style={{ flex: 1 }}><T bold size={18} mute={x.disqualified}>{x.name}</T><M>{x.qualified ? `Qualified. ${x.attested} attested${x.attested > s.rounds_needed ? `, best ${s.rounds_needed} count` : ''}` : x.disqualified ? `${x.attested} attested, ${x.short_by} short with ${x.still_possible || 'none'} still possible` : `${x.attested} attested, needs ${x.short_by} more, ${x.still_possible} still possible`}</M></View>
        <View style={{ backgroundColor: c.tile, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 4 }}><T head size={29} mute={x.disqualified}>{x.net_average === null ? '–' : Number(x.net_average).toFixed(2)}</T></View></Row>
        <View style={{ marginLeft: 42 }}><Strip member={x.member_id} /></View></Line>
    </Pressable>);
  return (
    <Screen tab top={top}>
      <View><H>{cur === 'all' ? 'Season standings' : data.brackets.find((b) => b.id === cur)!.name}</H><M>Average net score, lowest first. Past {plural(s.rounds_needed, 'round')}, only the best {s.rounds_needed} count.</M></View>
      {data.brackets.length > 0 && <Chips value={cur} onChange={setBr} items={[['all', 'Everyone'], ...data.brackets.map((b): [string, string] => [b.id, b.name])]} />}
      <Key />
      <View>{on.map(row)}{!on.length && <T mute>{list.length ? 'Nobody can still qualify.' : 'No players in this bracket yet.'}</T>}</View>
      {out.length > 0 && <View><H2>Disqualified ({out.length})</H2><M style={{ marginBottom: 8 }}>Not enough weeks left to reach {s.rounds_needed} attested rounds.</M>{out.map(row)}</View>}
    </Screen>
  );
}
