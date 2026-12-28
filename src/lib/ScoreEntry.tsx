import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { courseHandicap, live, niceDate, nineName, openDays, plural, shotsOn, sum, today, weekOf } from './golf';
import { Draft, store, useData } from './league';
import { Btn, Col, H, M, Row, Select, Stepper, T, Totals, useAction, useTheme } from './ui';

const blank = (): Draft => ({ nine: null, day: null, partner: null, holes: Array(9).fill(null), putts: Array(9).fill(null), trackPutts: false });

/** One 9-hole card. The draft is saved as you type, so closing the app mid-round is safe. */
export function ScoreEntry({ member, commissioner, onDone }: { member: string; commissioner?: boolean; onDone?: (how: 'sent' | 'saved') => void }) {
  const { data, queue, send } = useData(), c = useTheme(), { act, note, setMsg } = useAction();
  const key = `draft:${data.meId}:${member}`, [loaded, setLoaded] = useState<{ key: string; d: Draft } | null>(null);
  useEffect(() => { let on = true; (async () => {
    const d = await store.read<Draft>(key), last = await store.read<Partial<Draft>>('last:' + data.meId);
    if (on) setLoaded({ key, d: d ?? { ...blank(), nine: last?.nine ?? null, trackPutts: last?.trackPutts ?? false } });
  })(); return () => { on = false; }; }, [key, data.meId]);
  const s = data.season, player = data.members.find((m) => m.id === member);
  if (!s || s.status !== 'active' || !player) return <T>There’s no active season right now.</T>;
  if (player.handicap_index === null) return <T>{commissioner ? `${player.name} needs a handicap index first. Add it under Members.` : 'Your handicap index isn’t set yet. Add it on the Me tab and the commissioner will approve it.'}</T>;
  const nines = data.nines.filter((n) => n.active);
  if (!nines.length) return <T>The commissioner needs to add a course before rounds can be posted.</T>;
  if (loaded?.key !== key) return null;
  const now = today(data.league.timezone), waiting = queue.filter((q) => q.member === member);
  const taken = new Set([...data.rounds.filter((r) => r.member_id === member && live(r)).map((r) => r.week), ...waiting.map((q) => weekOf(s, q.draft.day!))]);
  const days = openDays(s, now, taken, commissioner);
  if (!days.length) return <T>{now < s.start_date ? `The season starts ${niceDate(s.start_date)}.` : commissioner ? `${player.name} has a round in every week so far.` : 'You’re all posted for now.'}</T>;
  const d = loaded.d, day = d.day && days.includes(d.day) ? d.day : days[0], nine = nines.find((n) => n.id === d.nine) ?? (nines.length === 1 ? nines[0] : undefined);
  const set = (p: Partial<Draft>) => { setMsg(null); const n = { ...d, ...p }; setLoaded({ key, d: n }); store.write(key, n).catch(() => {}); };
  const put = (k: 'holes' | 'putts', i: number, v: number) => set({ [k]: d[k].map((x, j) => (j === i ? v : x)) });
  const partners = data.members.filter((m) => m.active && m.id !== member), partner = partners.some((m) => m.id === d.partner) ? d.partner : null;
  const h = nine ? courseHandicap(Number(player.handicap_index), nine) : 0;
  const played = d.holes.map((x, i) => (x === null ? -1 : i)).filter((i) => i >= 0), gross = sum(d.holes);
  const net = nine ? gross - (played.length === 9 ? h : sum(played.map((i) => shotsOn(h, nine.stroke_index[i])))) : gross, rel = nine ? net - sum(played.map((i) => nine.pars[i])) : 0;
  const missing = !nine ? 'Choose the course' : played.length < 9 ? 'Enter all 9 holes' : d.trackPutts && d.putts.includes(null) ? 'Enter putts for all 9 holes' : !partner ? 'Choose who played with you' : '';
  const go = () => act(async () => {
    const draft: Draft = { ...d, day, nine: nine!.id, partner };
    const how = await send({ id: Crypto.randomUUID(), member, draft });
    await store.write('last:' + data.meId, { nine: draft.nine, trackPutts: d.trackPutts });
    await store.drop(key); setLoaded({ key, d: { ...blank(), nine: draft.nine, trackPutts: d.trackPutts } }); onDone?.(how);
  });
  return (
    <Col style={{ gap: 18 }}>
      <View><H>{commissioner ? `${player.name}, week ${weekOf(s, day)}` : `Your week ${weekOf(s, day)} round`}</H>{nine && <M>{h >= 0 ? `${plural(h, 'shot')} on this nine. A dot marks each one.` : `Plus handicap: you give back ${plural(-h, 'shot')}.`}</M>}</View>
      <Select label="Course" value={nine?.id ?? null} options={nines.map((n) => [n.id, nineName(n)])} onChange={(v) => set({ nine: v })} />
      <Select label="Date played" value={day} options={days.map((x) => [x, `${niceDate(x)}${x === now ? ' (today)' : ''}, week ${weekOf(s, x)}`])} onChange={(v) => set({ day: v })} />
      {nine && <>
        <Totals items={[['Gross', gross || '–'], [played.length ? `Net (${rel > 0 ? '+' + rel : rel || 'even'})` : 'Net', played.length ? net : '–'], ...(d.trackPutts ? [['Putts', sum(d.putts)] as [string, number]] : [])]} />
        <Row style={{ justifyContent: 'space-between' }}><T bold>Track putts</T><Switch accessibilityLabel="Track putts" value={d.trackPutts} onValueChange={(v) => set({ trackPutts: v })} trackColor={{ true: c.count, false: c.line }} /></Row>
        <View>
          {d.trackPutts && <Row style={{ justifyContent: 'flex-end', gap: 14, paddingBottom: 6 }}><T bold style={{ width: 130, textAlign: 'center' }}>Score</T><T bold style={{ width: 130, textAlign: 'center' }}>Putts</T></Row>}
          {nine.pars.map((par, i) => { const sh = shotsOn(h, nine.stroke_index[i]); return (
            <Row key={i} style={{ borderTopWidth: 1, borderColor: c.line, paddingVertical: 8, gap: 14 }}>
              <View style={{ flex: 1 }}><T head size={24} numberOfLines={1} accessibilityLabel={`Hole ${i + 1}${sh > 0 ? `, ${plural(sh, 'shot')}` : ''}`}>{i + 1}{sh > 0 ? ' ' + '•'.repeat(sh) : ''}</T><M>Par {par}</M></View>
              <Stepper label={`score, hole ${i + 1}`} value={d.holes[i]} start={par} min={1} max={20} onChange={(v) => put('holes', i, v)} />
              {d.trackPutts && <Stepper label={`putts, hole ${i + 1}`} value={d.putts[i]} start={2} min={0} max={12} onChange={(v) => put('putts', i, v)} />}
            </Row>); })}
        </View>
      </>}
      <Select label={commissioner ? 'Who played with them?' : 'Who played with you?'} value={partner} options={partners.map((m) => [m.id, m.name])} onChange={(v) => set({ partner: v })} empty="Choose a BFA" />
      {note}
      <Btn go title={missing || 'Send for attest'} disabled={!!missing} onPress={go} />
    </Col>
  );
}
