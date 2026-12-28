import { View } from 'react-native';
import { niceDate, nineName, Round, sum } from './golf';
import { useData } from './league';
import { M, T, Totals, useTheme } from './ui';

export function RoundCard({ r }: { r: Round }) {
  const { data } = useData(), c = useTheme(), n = data.nines.find((x) => x.id === r.nine_id);
  const row = (t: string, v: (number | string)[], bold?: boolean) => <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, paddingVertical: 5 }}><T size={14} mute style={{ width: 46 }}>{t}</T>{v.map((x, i) => <T key={i} size={15} bold={bold} maxFontSizeMultiplier={1.1} style={{ flex: 1, textAlign: 'center' }}>{x}</T>)}</View>;
  return <View style={{ gap: 10 }}><M>{nineName(n)}. {niceDate(r.played_on)}.</M><Totals items={[['Gross', r.gross], ['Shots', r.course_handicap], ['Net', r.net], ...(r.putts ? [['Putts', sum(r.putts)] as [string, number]] : [])]} />
    <View>{row('Hole', [1, 2, 3, 4, 5, 6, 7, 8, 9])}{n && row('Par', n.pars)}{row('Score', r.holes, true)}{r.putts && row('Putts', r.putts)}</View></View>;
}
