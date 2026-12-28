import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// The publishable key is meant to ship in the app. Access is controlled by the database rules.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://qmdzujtfvgnnzaqfpwad.supabase.co';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_Wfk75HQIG_JKuQWoSpj61A_OvSoU8oH';

export const supabase = createClient(url, key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => (s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()));
}

export class NetError extends Error {}
type Res<T> = { data: T | null; error: { message: string; code?: string } | null; status: number };
/** Unwraps a Supabase reply into data, or throws an error whose message can be shown to a player. */
export async function ok<T>(p: PromiseLike<Res<T>>): Promise<T> {
  let r: Res<T>;
  try { r = await p; } catch { throw new NetError('No connection. Try again when you have signal.'); }
  if (!r.error) return r.data as T;
  const { code, message } = r.error;
  if (r.status === 0 || r.status >= 502 || /failed to fetch|network request failed|fetch failed/i.test(message)) throw new NetError('No connection. Try again when you have signal.');
  if (code === 'P0001' || code === '42501') throw new Error(/permission denied|row-level/i.test(message) ? 'You don’t have access to that.' : message);
  if (code === '23514' || code?.startsWith('22')) throw new Error('One of the values isn’t allowed. Check what you entered.');
  throw new Error('Something went wrong. Please try again.');
}
export const rpc = <T = unknown>(fn: string, args: Record<string, unknown> = {}) => ok<T>(supabase.rpc(fn, args) as unknown as PromiseLike<Res<T>>);
export const say = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');
