import { useState } from 'react';
import { View } from 'react-native';
import { Bracket, plural, Season } from '@/lib/golf';
import { useData } from '@/lib/league';
import { rpc } from '@/lib/supabase';
import { Btn, Col, confirm, Field, H, H2, Line, M, Row, Screen, Select, T, useAction } from '@/lib/ui';

function Names({ s, saved }: { s: Season; saved: Bracket[] }) {
  const { refresh, data } = useData(), { act, note } = useAction(), [L, setL] = useState<{ id: string | null; name: string }[]>(saved.map((b) => ({ id: b.id, name: b.name })));
  const save = () => act(async () => {
    if (L.some((b) => !b.name.trim())) throw new Error('Give every bracket a name.');
    const gone = saved.filter((b) => !L.some((x) => x.id === b.id) && Object.values(data.inBracket).includes(b.id));
    if (gone.length && !(await confirm(`Remove ${gone.map((b) => b.name).join(' and ')}?`, 'Players in it will need a new bracket.', 'Remove'))) return;
    await rpc('set_brackets', { p_season: s.id, p_brackets: L }); await refresh();
  });
  return <Col><H>Brackets ({L.length})</H><M>Each bracket gets its own standings. Remove them all for one league-wide field.</M>
    {L.map((b, i) => <Row key={b.id ?? 'n' + i} style={{ alignItems: 'flex-end' }}><Field label={`Bracket ${i + 1}`} value={b.name} maxLength={30} onChangeText={(t) => setL(L.map((x, j) => (j === i ? { ...x, name: t } : x)))} /><Btn title="Remove" label={`Remove bracket ${i + 1}`} onPress={() => setL(L.filter((_, j) => j !== i))} /></Row>)}
    {note}<Row>{L.length < 16 && <Btn grow title="Add bracket" onPress={() => setL([...L, { id: null, name: '' }])} />}<Btn grow go title="Save brackets" onPress={save} /></Row></Col>;
}
export default function Brackets() {
  const { data, refresh } = useData(), { act, note } = useAction(), s = data.season;
  if (!s) return <Screen><T>Start a season first, then set up its brackets.</T></Screen>;
  const on = data.members.filter((m) => m.active), none = on.filter((m) => !data.inBracket[m.id]).length;
  return <Screen><Names key={data.brackets.map((b) => b.id + b.name).join()} s={s} saved={data.brackets} />
    {data.brackets.length > 0 && <View><H2>Players</H2><M style={{ marginBottom: 8 }}>{none ? `${plural(none, 'player')} without a bracket.` : 'Everyone is placed.'}</M>{note}{on.map((m) => <Line key={m.id}><Select label={m.name} value={data.inBracket[m.id] ?? ''} options={[['', 'No bracket'], ...data.brackets.map((b): [string, string] => [b.id, b.name])]} onChange={(v) => act(async () => { await rpc('assign_bracket', { p_season: s.id, p_member: m.id, p_bracket: v || null }); await refresh(); })} /></Line>)}</View>}</Screen>;
}
