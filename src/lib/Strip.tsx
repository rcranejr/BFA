import { View } from 'react-native';
import { countingIds, live } from './golf';
import { useData } from './league';
import { useTheme } from './ui';

/** One box per week: counting, dropped, awaiting attest or not played. */
export function Strip({ member }: { member: string }) {
  const { data } = useData(), c = useTheme(), s = data.season;
  if (!s) return null;
  const mine = data.rounds.filter((r) => r.member_id === member && live(r)), counts = countingIds(mine, s);
  return <View accessible accessibilityLabel={`${counts.size} counting rounds`} style={{ flexDirection: 'row', gap: 2 }}>{Array.from({ length: s.weeks }, (_, i) => {
    const r = mine.find((x) => x.week === i + 1), bg = !r ? 'transparent' : r.status === 'pending' ? c.flag : counts.has(r.id) ? c.count : c.drop;
    return <View key={i} style={{ flex: 1, height: 12, borderRadius: 2, borderWidth: 1, borderColor: r ? bg : c.line, backgroundColor: bg }} />;
  })}</View>;
}
