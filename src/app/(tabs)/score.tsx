import { useState } from 'react';
import { View } from 'react-native';
import { niceDate, Round, today, weekOf } from '@/lib/golf';
import { store, useData } from '@/lib/league';
import { RoundCard } from '@/lib/RoundCard';
import { ScoreEntry } from '@/lib/ScoreEntry';
import { rpc } from '@/lib/supabase';
import { Btn, Col, confirm, Field, H, H2, Line, M, Row, Screen, T, useAction } from '@/lib/ui';

function Attest({ r }: { r: Round }) {
  const { data, refresh } = useData(), { act, note } = useAction(), [back, setBack] = useState(false), [why, setWhy] = useState('');
  const go = (yes: boolean) => act(async () => { await rpc('attest_round', { p_round: r.id, p_approve: yes, p_note: yes ? null : why }); await refresh(); });
  return <Col><H2>{data.members.find((m) => m.id === r.member_id)?.name}, week {r.week}</H2><RoundCard r={r} />{note}
    {back ? <><Field label="What needs fixing?" value={why} onChangeText={setWhy} maxLength={200} autoFocus /><Row><Btn grow title="Cancel" onPress={() => setBack(false)} /><Btn grow go title="Send back" disabled={!why.trim()} onPress={() => go(false)} /></Row></>
      : <Row><Btn grow title="Send back" onPress={() => setBack(true)} /><Btn grow go title="Attest round" onPress={() => go(true)} /></Row>}</Col>;
}
export default function Score() {
  const { data, me, queue, unqueue, refresh } = useData(), { act, note, setMsg } = useAction(), [form, setForm] = useState(0);
  const s = data.season, now = today(data.league.timezone), name = (id: string) => data.members.find((m) => m.id === id)?.name ?? 'your partner';
  const mine = data.rounds.filter((r) => r.member_id === me.id), waiting = data.rounds.filter((r) => r.attester_id === me.id && r.status === 'pending');
  const pending = mine.filter((r) => r.status === 'pending'), thisWeek = s ? weekOf(s, now) : 0;
  const latest = (r: Round) => !mine.some((x) => x.week === r.week && x.submitted_at > r.submitted_at);
  const returned = mine.filter((r) => r.status === 'returned' && latest(r) && !queue.some((q) => q.member === me.id && s && weekOf(s, q.draft.day!) === r.week) && r.week >= thisWeek - 1), done = mine.find((r) => r.week === thisWeek && r.status === 'attested');
  const edit = async (d: { nine_id: string; played_on: string; attester_id: string; holes: number[]; putts: number[] | null }) => { await store.write(`draft:${me.id}:${me.id}`, { nine: d.nine_id, day: d.played_on, partner: d.attester_id, holes: d.holes, putts: d.putts ?? Array(9).fill(null), trackPutts: !!d.putts }); setForm((f) => f + 1); };
  return (
    <Screen tab>
      {waiting.length > 0 && <Col><View><H>Rounds to attest ({waiting.length})</H><M>Confirm only rounds you played in. Nothing counts until it’s attested.</M></View>{waiting.map((r) => <Line key={r.id}><Attest r={r} /></Line>)}</Col>}
      {queue.map((q) => <Col key={q.id}><H2>{q.member === me.id ? 'Your round' : name(q.member) + '’s round'}, {niceDate(q.draft.day!)}</H2>{q.error ? <><T red bold>{q.error}</T><Row><Btn grow title="Delete" onPress={async () => { if (await confirm('Delete this round?', 'The scores you entered will be lost.', 'Delete')) await unqueue(q.id); }} /><Btn grow go title="Edit and resend" onPress={async () => { await store.write(`draft:${me.id}:${q.member}`, q.draft); await unqueue(q.id); setForm((f) => f + 1); }} /></Row></> : <><T>Saved on this phone. It sends by itself when you have signal.</T><Btn title="Try now" onPress={refresh} /></>}</Col>)}
      {note}
      {pending.map((r) => <Col key={r.id}><View><H>Week {r.week}: waiting on {name(r.attester_id)}</H><M>It counts once your playing partner confirms it.</M></View><RoundCard r={r} />
        <Btn title="Pull back and edit" onPress={() => act(async () => { await rpc('withdraw_round', { p_round: r.id }); await edit(r); await refresh(); })} /></Col>)}
      {returned.map((r) => <Col key={r.id}><H2>Week {r.week} was sent back</H2><T>{name(r.attester_id)}: {r.status_note}</T><Btn title="Load it to fix" onPress={() => edit(r)} /></Col>)}
      {done && <Col><View><H>Week {done.week}: attested</H><M>This round is official and in the standings.</M></View><RoundCard r={done} /></Col>}
      <ScoreEntry key={form} member={me.id} onDone={(h) => { setMsg(null); act(async () => {}, h === 'sent' ? 'Sent to your playing partner.' : 'Saved. It will send when you have signal.'); }} />
    </Screen>
  );
}
