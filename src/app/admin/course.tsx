import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useData } from '@/lib/league';
import { rpc } from '@/lib/supabase';
import { Btn, Col, Field, H, M, Row, Screen, Stepper, T, useAction, useTheme } from '@/lib/ui';

export default function Course() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { data, refresh } = useData(), n = data.nines.find((x) => x.id === id), { act, note } = useAction(), router = useRouter(), c = useTheme();
  const [f, setF] = useState({ course: n?.course_name ?? '', nine: n?.nine_name ?? 'Front', tee: n?.tee_name ?? '', rating: n ? Number(n.rating).toFixed(1) : '', slope: n ? String(n.slope) : '' });
  const [pars, setPars] = useState(n?.pars ?? Array<number>(9).fill(4)), [hc, setHc] = useState<string[]>(n?.stroke_index.map(String) ?? Array(9).fill(''));
  const t = (k: keyof typeof f) => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: v }) });
  const save = (active: boolean) => act(async () => {
    const r = Number(f.rating), s = Number(f.slope), h = hc.map(Number);
    if (!f.course.trim() || !f.nine.trim() || !f.tee.trim()) throw new Error('Enter the course, nine and tees.');
    if (!(r >= 20 && r <= 45)) throw new Error('Enter the 9-hole course rating, between 20 and 45. If the card only shows 18 holes, look up the nine’s own rating on the USGA course database.');
    if (!Number.isInteger(s) || s < 55 || s > 155) throw new Error('Slope is a whole number from 55 to 155.');
    if (h.some((x) => !Number.isInteger(x) || x < 1 || x > 18) || new Set(h).size !== 9) throw new Error('Enter 9 different hole handicaps from 1 to 18.');
    await rpc('save_nine', { p_id: n?.id ?? null, p_course: f.course, p_nine: f.nine, p_tee: f.tee, p_rating: r, p_slope: s, p_pars: pars, p_hole_handicaps: h, p_active: active }); await refresh(); router.back();
  });
  return <Screen><Col style={{ gap: 16 }}><H>{n ? 'Edit nine' : 'Add a nine'}</H>
    <Field label="Course" {...t('course')} maxLength={80} autoCapitalize="words" /><Row style={{ alignItems: 'flex-start' }}><Field label="Nine" {...t('nine')} maxLength={40} /><Field label="Tees" {...t('tee')} placeholder="White" maxLength={40} /></Row>
    <Row style={{ alignItems: 'flex-start' }}><Field label="9-hole rating" {...t('rating')} keyboardType="decimal-pad" placeholder="35.4" /><Field label="Slope" {...t('slope')} keyboardType="number-pad" placeholder="125" maxLength={3} /></Row>
    <View><Row style={{ paddingBottom: 6 }}><T bold style={{ flex: 1 }}>Hole</T><T bold style={{ width: 130, textAlign: 'center' }}>Par</T><T bold style={{ width: 84, textAlign: 'center' }}>Handicap</T></Row>
      {pars.map((p, i) => <Row key={i} style={{ borderTopWidth: 1, borderColor: c.line, paddingVertical: 8 }}><T head size={24} style={{ flex: 1 }}>{i + 1}</T><Stepper label={`par, hole ${i + 1}`} value={p} start={4} min={3} max={6} onChange={(v) => setPars(pars.map((x, j) => (j === i ? v : x)))} />
        <TextInput accessibilityLabel={`Handicap, hole ${i + 1}`} value={hc[i]} onChangeText={(v) => setHc(hc.map((x, j) => (j === i ? v.replace(/\D/g, '') : x)))} keyboardType="number-pad" maxLength={2} style={{ width: 84, minHeight: 44, borderWidth: 1, borderColor: c.line, borderRadius: 8, textAlign: 'center', fontSize: 18, color: c.ink }} /></Row>)}</View>
    <M>Use the hole handicaps printed on the card. For a back nine, enter holes 10 to 18 in order.</M>
    {note}<Btn go title="Save" onPress={() => save(n?.active ?? true)} />{n && <Btn title={n.active ? 'Hide from the list' : 'Show in the list'} onPress={() => save(!n.active)} />}</Col></Screen>;
}
