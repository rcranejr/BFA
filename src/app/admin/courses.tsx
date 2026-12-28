import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { sum } from '@/lib/golf';
import { useData } from '@/lib/league';
import { Btn, H, Line, M, Row, Screen, T } from '@/lib/ui';

export default function Courses() {
  const { data } = useData(), router = useRouter();
  return <Screen><Row style={{ justifyContent: 'space-between' }}><H>Courses</H><Btn go title="Add a nine" onPress={() => router.push('/admin/course')} /></Row><M>Add each nine and set of tees the league plays. You’ll need the scorecard.</M>
    <View>{data.nines.map((n) => <Pressable key={n.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/admin/course', params: { id: n.id } })}><Line><T bold mute={!n.active}>{n.course_name}, {n.nine_name}</T><M>{n.tee_name} tees, par {sum(n.pars)}, rating {Number(n.rating).toFixed(1)}, slope {n.slope}{n.active ? '' : '. Hidden'}</M></Line></Pressable>)}{!data.nines.length && <T mute>No courses yet.</T>}</View></Screen>;
}
