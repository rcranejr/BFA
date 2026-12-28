import { useState } from 'react';
import { View } from 'react-native';
import { useData } from '@/lib/league';
import { rpc } from '@/lib/supabase';
import { Btn, Col, Field, H, H2, Line, Row, Screen, T, useAction } from '@/lib/ui';

export default function AdminNews() {
  const { data, refresh } = useData(), { act, note } = useAction(), [body, setBody] = useState('');
  return <Screen><Col><H>New announcement</H><Field label="Message" value={body} onChangeText={setBody} multiline maxLength={500} hint="The newest one shows at the top of Standings." />{note}<Btn go title="Post to the league" disabled={!body.trim()} onPress={() => act(async () => { await rpc('post_announcement', { p_body: body }); setBody(''); await refresh(); }, 'Posted.')} /></Col>
    <View><H2 style={{ marginBottom: 8 }}>Showing now</H2>{data.news.map((n) => <Line key={n.id}><Row style={{ justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{n.body}</T><Btn title="Remove" onPress={() => act(async () => { await rpc('remove_announcement', { p_id: n.id }); await refresh(); })} /></Row></Line>)}{!data.news.length && <T mute>None.</T>}</View></Screen>;
}
