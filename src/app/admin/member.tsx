import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Member, parseIndex, showIndex } from '@/lib/golf';
import { useData } from '@/lib/league';
import { ok, rpc, say, supabase } from '@/lib/supabase';
import { Btn, Col, Field, H, M, Row, Screen, T, useAction, useTheme } from '@/lib/ui';

function Form({ m, oldEmail }: { m: Member | null; oldEmail: string }) {
  const { data, refresh } = useData(), { act, note } = useAction(), router = useRouter(), c = useTheme(), self = m?.id === data.meId;
  const [name, setName] = useState(m?.name ?? ''), [email, setEmail] = useState(oldEmail), [idx, setIdx] = useState(m?.handicap_index == null ? '' : showIndex(m.handicap_index)), [ghin, setGhin] = useState(m?.ghin ?? ''), [on, setOn] = useState(m?.active ?? true), [com, setCom] = useState(m?.is_commissioner ?? false);
  const save = () => act(async () => {
    if (!name.trim()) throw new Error('Enter a name.');
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error('Check the email address.');
    if (ghin.trim() && !/^\d{5,12}$/.test(ghin.trim())) throw new Error('A GHIN number has 5 to 12 digits.');
    await rpc('save_member', { p_id: m?.id ?? null, p_name: name, p_email: email, p_handicap_index: idx.trim() ? parseIndex(idx) : null, p_ghin: ghin, p_active: on, p_is_commissioner: com });
    await refresh(); router.back();
  });
  const sw = (t: string, d: string, v: boolean, f: (b: boolean) => void) => <Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T bold>{t}</T><M>{d}</M></View><Switch accessibilityLabel={t} value={v} onValueChange={f} trackColor={{ true: c.count, false: c.line }} /></Row>;
  return <Col style={{ gap: 16 }}><H>{m ? m.name : 'Add member'}</H>
    <Field label="Name" value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" />
    <Field label="Email" value={email} onChangeText={setEmail} editable={!self} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" hint={self ? 'Your own sign-in email can’t be changed here.' : m?.user_id ? 'Changing this signs them out of their current sign-in.' : 'They sign in with this. Other members can’t see it.'} />
    <Field label="Handicap index" value={idx} onChangeText={setIdx} keyboardType="numbers-and-punctuation" placeholder="12.4" hint="From GHIN. Applies to rounds posted from now on." />
    <Field label="GHIN number" value={ghin} onChangeText={setGhin} keyboardType="number-pad" maxLength={12} />
    {m && sw('Active', 'Inactive members can’t sign in, but their rounds are kept.', on, setOn)}{sw('Commissioner', 'Can change settings, members and scores.', com, setCom)}
    {note}<Btn go title="Save member" onPress={save} /></Col>;
}
export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { data } = useData(), m = data.members.find((x) => x.id === id) ?? null, [email, setEmail] = useState<string | null>(id ? null : ''), [err, setErr] = useState('');
  // The email must load first: saving a blank one would remove it.
  useEffect(() => { if (id) ok<{ email: string } | null>(supabase.from('member_emails').select('email').eq('member_id', id).maybeSingle() as never).then((r) => setEmail(r?.email ?? '')).catch((e) => setErr(say(e))); }, [id]);
  return <Screen>{email !== null ? <Form m={m} oldEmail={email} /> : err ? <T red>{err}</T> : <T mute>Loading</T>}</Screen>;
}
