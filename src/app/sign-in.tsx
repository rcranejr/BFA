import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLeague } from '@/lib/league';
import { NetError, supabase } from '@/lib/supabase';
import { Btn, Col, Field, H, T, useAction, useTheme } from '@/lib/ui';

export default function SignIn() {
  const { phase, note, refresh, signOut } = useLeague(), c = useTheme(), { act, note: msg, setMsg } = useAction();
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const fail = (e: { message: string; status?: number; code?: string } | null) => {
    if (!e) return;
    if (!e.status || /fetch|network/i.test(e.message)) throw new NetError('No connection. Try again when you have signal.');
    if (e.status === 429) throw new Error('Too many tries. Wait a few minutes, then ask for a new code.');
    if (/expired|invalid/i.test(e.message) && sent) throw new Error('That code isn’t right or has expired. Check it, or send a new one.');
    throw new Error('Couldn’t sign you in. Check your email address and try again.');
  };
  const ask = () => act(async () => {
    const em = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(em)) throw new Error('Enter your email address.');
    fail((await supabase.auth.signInWithOtp({ email: em })).error); setCode(''); setSent(true);
  });
  const check = () => act(async () => fail((await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' })).error));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.board }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
          <View style={{ padding: 24, paddingVertical: 48 }}><T head size={56} color="#fff">BFA league</T><T color="#c4dacd" size={18}>Scores, attests and standings</T></View>
          <View style={{ backgroundColor: c.bg, padding: 24, paddingBottom: 48 }}>
            <Col style={{ maxWidth: 480, width: '100%', alignSelf: 'center', gap: 16 }}>
              {phase === 'notOnList' || phase === 'offline' ? <>
                <H>{phase === 'offline' ? 'No connection' : 'Not on the list yet'}</H><T>{note}</T>
                <Btn go title="Try again" onPress={refresh} /><Btn title="Use a different email" onPress={async () => { setSent(false); setMsg(null); await signOut(); }} />
              </> : !sent ? <>
                <H>Sign in</H>
                <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" onSubmitEditing={ask} hint="Use the email the commissioner has for you." />
                {msg}<Btn go title="Email me a code" onPress={ask} />
              </> : <>
                <H>Check your email</H><T>We sent a code to {email.trim()}.</T>
                <Field label="Code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, ''))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10} />
                {msg}<Btn go title="Sign in" disabled={code.length < 6} onPress={check} /><Btn title="Send a new code" onPress={ask} /><Btn title="Change email" onPress={() => { setSent(false); setMsg(null); }} />
              </>}
            </Col>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
