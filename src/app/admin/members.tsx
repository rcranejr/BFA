import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { showIndex } from '@/lib/golf';
import { useData } from '@/lib/league';
import { Btn, H, Line, M, Row, Screen, T } from '@/lib/ui';

export default function Members() {
  const { data } = useData(), router = useRouter(), L = [...data.members].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  return <Screen><Row style={{ justifyContent: 'space-between' }}><H>Members ({L.filter((m) => m.active).length})</H><Btn go title="Add member" onPress={() => router.push('/admin/member')} /></Row>
    <View>{L.map((m) => <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Edit ${m.name}`} onPress={() => router.push({ pathname: '/admin/member', params: { id: m.id } })}><Line><Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T bold mute={!m.active}>{m.name}{m.is_commissioner ? ' (commissioner)' : ''}</T><M>{m.active ? `Index ${showIndex(m.handicap_index)}. ${m.user_id ? 'Signed in' : 'Hasn’t signed in yet'}` : 'Inactive, rounds kept'}</M></View><T mute size={22}>›</T></Row></Line></Pressable>)}</View></Screen>;
}
