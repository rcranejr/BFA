import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { parseIndex, showIndex } from '@/lib/golf';
import { useData } from '@/lib/league';
import { rpc } from '@/lib/supabase';
import { Btn, Col, confirm, Field, H, H2, M, Screen, T, Totals, useAction } from '@/lib/ui';

export default function Me() {
  const { data, me, refresh, signOut, queue } = useData(), router = useRouter(), a = useAction(), b = useAction(), [idx, setIdx] = useState(''), [ghin, setGhin] = useState(me.ghin ?? '');
  const st = data.standings.find((s) => s.member_id === me.id), req = data.requests.find((r) => r.member_id === me.id);
  return <Screen tab>
    <View><H>{me.name}</H><M>{data.brackets.find((x) => x.id === data.inBracket[me.id])?.name ?? 'No bracket'}</M></View>
    <Totals items={[['Index', showIndex(me.handicap_index)], ['Attested', st?.attested ?? 0], ['Avg net', st?.net_average == null ? '–' : Number(st.net_average).toFixed(2)]]} />
    {data.season && <Btn title="See my rounds" onPress={() => router.push(`/player/${me.id}`)} />}
    <Col><H2>Handicap index</H2>{req && <T>Waiting on the commissioner to approve {showIndex(req.new_index)}.</T>}<Field label="New index from GHIN" value={idx} onChangeText={setIdx} keyboardType="numbers-and-punctuation" placeholder="12.4" hint="Applies to rounds posted after it’s approved." />{a.note}<Btn title="Ask to change it" disabled={!idx.trim()} onPress={() => a.act(async () => { await rpc('request_handicap', { p_new_index: parseIndex(idx) }); setIdx(''); await refresh(); }, 'Sent to the commissioner.')} /></Col>
    <Col><H2>GHIN number</H2><Field label="GHIN number" value={ghin} onChangeText={setGhin} keyboardType="number-pad" maxLength={12} hint="Members can see this on your profile." />{b.note}<Btn title="Save GHIN number" disabled={ghin.trim() === (me.ghin ?? '')} onPress={() => b.act(async () => { if (ghin.trim() && !/^\d{5,12}$/.test(ghin.trim())) throw new Error('A GHIN number has 5 to 12 digits.'); await rpc('update_my_ghin', { p_ghin: ghin }); await refresh(); }, 'Saved.')} /></Col>
    <Btn title="Sign out" onPress={async () => { if (await confirm('Sign out?', queue.length ? 'You have a round that hasn’t been sent. It stays on this phone and sends after you sign back in.' : 'You’ll need a new email code to sign back in.', 'Sign out')) await signOut(); }} />
  </Screen>;
}
