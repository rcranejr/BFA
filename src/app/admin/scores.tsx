import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { live, Round } from '@/lib/golf';
import { useData } from '@/lib/league';
import { Btn, H, H2, Line, M, Row, Screen, Select, T } from '@/lib/ui';

export default function Scores() {
  const { data } = useData(), router = useRouter(), [who, setWho] = useState<string | null>(null), name = (id: string) => data.members.find((m) => m.id === id)?.name;
  const row = (r: Round) => <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push(`/round/${r.id}`)}><Line><Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T bold>{name(r.member_id)}, week {r.week}</T><M>{r.net} net, {r.gross} gross. {r.status === 'pending' ? 'Waiting on' : 'Attested by'} {name(r.attester_id)}</M></View><T mute size={22}>›</T></Row></Line></Pressable>;
  const pend = data.rounds.filter((r) => r.status === 'pending').sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)), mine = data.rounds.filter((r) => r.member_id === who && live(r)).sort((a, b) => b.week - a.week);
  return <Screen><Row style={{ justifyContent: 'space-between' }}><H>Scores</H><Btn title="Post for a player" onPress={() => router.push('/admin/post')} /></Row>
    <View><H2 style={{ marginBottom: 8 }}>Waiting for an attest ({pend.length})</H2>{pend.map(row)}{!pend.length && <T mute>None.</T>}</View>
    <Select label="Find a player’s rounds" value={who} onChange={setWho} options={data.members.map((m) => [m.id, m.name])} />{who && <View>{mine.map(row)}{!mine.length && <T mute>No rounds this season.</T>}</View>}</Screen>;
}
