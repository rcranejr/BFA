import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Round, sum } from '@/lib/golf';
import { useData } from '@/lib/league';
import { RoundCard } from '@/lib/RoundCard';
import { rpc } from '@/lib/supabase';
import { Btn, Col, confirm, Field, H, H2, M, Row, Screen, Stepper, T, useAction } from '@/lib/ui';

function Fix({ r }: { r: Round }) {
  const { data, me, refresh } = useData(), { act, note } = useAction(), router = useRouter(), [holes, setHoles] = useState(r.holes), [why, setWhy] = useState('');
  const n = data.nines.find((x) => x.id === r.nine_id), same = holes.every((x, i) => x === r.holes[i]), need = !why.trim();
  return <Col style={{ gap: 14 }}><View><H2>Commissioner</H2><M>Every action here needs a reason and shows in the league log.</M></View>
    <Field label="Reason" value={why} onChangeText={setWhy} maxLength={200} />{note}
    {r.status === 'pending' && r.member_id !== me.id && r.attester_id !== me.id && <Row><Btn grow title="Send back" disabled={need} onPress={() => act(async () => { await rpc('attest_round', { p_round: r.id, p_approve: false, p_note: why }); await refresh(); router.back(); })} /><Btn grow title="Attest for partner" disabled={need} onPress={() => act(async () => { await rpc('attest_round', { p_round: r.id, p_approve: true, p_note: why }); setWhy(''); await refresh(); }, 'Attested.')} /></Row>}
    <T bold>Correct the score (gross {sum(holes)})</T>
    {holes.map((x, i) => <Row key={i} style={{ justifyContent: 'space-between' }}><T>Hole {i + 1}{n ? `, par ${n.pars[i]}` : ''}</T><Stepper label={`hole ${i + 1}`} value={x} start={x} min={1} max={20} onChange={(v) => setHoles(holes.map((y, j) => (j === i ? v : y)))} /></Row>)}
    <Btn go title={same ? 'Change a hole to correct it' : need ? 'Add a reason above' : 'Save correction'} disabled={same || need} onPress={() => act(async () => { await rpc('correct_round', { p_round: r.id, p_holes: holes, p_reason: why }); setWhy(''); await refresh(); }, 'Correction saved.')} />
    <Btn title="Remove this round" disabled={need} onPress={async () => { if (await confirm('Remove this round?', 'It stops counting and the player can post that week again if it’s still open.', 'Remove')) await act(async () => { await rpc('void_round', { p_round: r.id, p_reason: why }); await refresh(); router.back(); }); }} /></Col>;
}
export default function RoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), { data, me } = useData(), r = data.rounds.find((x) => x.id === id), name = (x?: string) => data.members.find((m) => m.id === x)?.name ?? '';
  if (!r) return <Screen><T>Round not found.</T></Screen>;
  return <Screen><Stack.Screen options={{ title: `Week ${r.week}` }} /><View><H>{name(r.member_id)}, week {r.week}</H><M>{r.status === 'attested' ? 'Attested by' : r.status === 'pending' ? 'Waiting on' : 'Sent back by'} {name(r.attester_id)}{r.status_note ? `. ${r.status_note}` : ''}</M></View><RoundCard r={r} />
    {me.is_commissioner && (r.status === 'pending' || r.status === 'attested') && <Fix key={r.id + r.holes.join()} r={r} />}</Screen>;
}
