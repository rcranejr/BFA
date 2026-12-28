import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { plural, showIndex } from '@/lib/golf';
import { useData } from '@/lib/league';
import { rpc } from '@/lib/supabase';
import { Btn, Col, H, H2, Line, M, Row, Screen, T, useAction } from '@/lib/ui';

export default function Admin() {
  const { data, refresh } = useData(), router = useRouter(), { act, note } = useAction(), s = data.season?.status === 'active' ? data.season : null, on = data.members.filter((m) => m.active);
  const pend = data.rounds.filter((r) => r.status === 'pending').length, nines = data.nines.filter((n) => n.active).length;
  const links = [
    ['Season', s ? `${s.name}: ${s.weeks} weeks, ${s.rounds_needed} rounds needed` : 'No active season', '/admin/season'],
    ['Members', plural(on.length, 'active member'), '/admin/members'],
    ['Brackets', data.brackets.map((b) => b.name).join(', ') || 'None', '/admin/brackets'],
    ['Courses', nines ? plural(nines, 'nine') : 'Add one before anyone can post', '/admin/courses'],
    ['Scores', pend ? `${plural(pend, 'round')} waiting for an attest` : 'Correct, remove or post a round', '/admin/scores'],
    ['Announcements', data.news.length ? `${data.news.length} showing` : 'None showing', '/admin/news'],
  ] as const;
  return <Screen tab><H>Commissioner</H>{note}
    {data.requests.length > 0 && <Col><H2>Handicap changes</H2>{data.requests.map((q) => { const m = data.members.find((x) => x.id === q.member_id); const go = (yes: boolean) => act(async () => { await rpc('decide_handicap', { p_request: q.id, p_approve: yes }); await refresh(); }); return <Line key={q.id} style={{ gap: 10 }}><T bold>{m?.name}: {showIndex(m?.handicap_index ?? null)} to {showIndex(q.new_index)}</T><Row><Btn grow title="Decline" label={`Decline ${m?.name}`} onPress={() => go(false)} /><Btn grow go title="Approve" label={`Approve ${m?.name}`} onPress={() => go(true)} /></Row></Line>; })}</Col>}
    <View>{links.map(([t, d, to]) => <Pressable key={t} accessibilityRole="button" accessibilityLabel={t} onPress={() => router.push(to)}><Line><Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T bold size={18}>{t}</T><M>{d}</M></View><T mute size={22}>›</T></Row></Line></Pressable>)}</View>
  </Screen>;
}
