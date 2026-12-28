import { useState } from 'react';
import { View } from 'react-native';
import { niceDate, Season, validDate } from '@/lib/golf';
import { useData } from '@/lib/league';
import { rpc } from '@/lib/supabase';
import { Btn, Chips, Col, confirm, Field, H, Line, M, Row, Screen, Stepper, T, useAction } from '@/lib/ui';

function Form({ s, onSaved }: { s: Season | null; onSaved: (id: string) => void }) {
  const { data, refresh } = useData(), { act, note } = useAction();
  const [name, setName] = useState(s?.name ?? ''), [start, setStart] = useState(s?.start_date ?? ''), [weeks, setWeeks] = useState(s?.weeks ?? 20), [need, setNeed] = useState(s?.rounds_needed ?? 15), [grace, setGrace] = useState(s?.grace_days ?? 2);
  const locked = !!s && data.season?.id === s.id && data.rounds.length > 0;
  const save = () => act(async () => {
    if (!name.trim()) throw new Error('Name the season.');
    if (!validDate(start.trim())) throw new Error('Enter the start date like 2027-04-05.');
    const id = await rpc<string>('save_season', { p_id: s?.id ?? null, p_name: name, p_start_date: start.trim(), p_weeks: weeks, p_rounds_needed: need, p_grace_days: grace });
    await refresh(); onSaved(id);
  }, 'Saved.');
  const status = (st: string) => act(async () => { await rpc('set_season_status', { p_season: s!.id, p_status: st }); await refresh(); });
  const line = (t: string, d: string, v: number, min: number, max: number, set: (n: number) => void) => <Line><Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T bold>{t}</T><M>{d}</M></View><Stepper label={t} value={v} start={v} min={min} max={max} onChange={set} /></Row></Line>;
  return <Col style={{ gap: 16 }}><H>{s ? s.name : 'New season'}</H>
    <Field label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="Spring 2027" />
    <Field label="First day of week 1" value={start} onChangeText={setStart} editable={!locked} placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" hint={locked ? 'Locked because rounds are posted.' : validDate(start) ? `${niceDate(start)}. Each week starts on this day.` : 'Each league week starts on this day of the week.'} />
    <View>{line('Total weeks', 'Length of the season', weeks, 1, 52, (n) => { setWeeks(n); setNeed(Math.min(need, n)); })}{line('Attested rounds needed', 'To qualify. The same number of best rounds count.', need, 1, weeks, setNeed)}{line('Extra days to post', 'After a week ends', grace, 0, 7, setGrace)}</View>
    {note}<Btn go title={s ? 'Save changes' : 'Create season'} onPress={save} />
    {s?.status === 'draft' && <Btn title="Start this season" onPress={async () => { if (await confirm('Start this season?', 'Members can post rounds once week 1 begins.', 'Start')) await status('active'); }} />}
    {s?.status === 'active' && <Btn title="End this season" onPress={async () => { if (await confirm('End this season?', 'Posting stops and the standings become final. You can reopen it.', 'End season')) await status('complete'); }} />}
    {s?.status === 'complete' && <Btn title="Reopen this season" onPress={() => status('active')} />}</Col>;
}
export default function SeasonScreen() {
  const { data } = useData(), [id, setId] = useState(data.season?.id ?? data.seasons[0]?.id ?? 'new'), s = data.seasons.find((x) => x.id === id) ?? null;
  return <Screen>{data.seasons.length > 0 && <Chips value={id} onChange={setId} items={[...data.seasons.map((x): [string, string] => [x.id, x.name + (x.status === 'draft' ? ' (not started)' : x.status === 'complete' ? ' (ended)' : '')]), ['new', 'New season']]} />}<Form key={id} s={s} onSaved={setId} /></Screen>;
}
