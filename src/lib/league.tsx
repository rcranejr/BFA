import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Bracket, HcpRequest, Member, News, Nine, Round, Season, Standing } from './golf';
import { NetError, ok, rpc, say, supabase } from './supabase';

export type Draft = { nine: string | null; day: string | null; partner: string | null; holes: (number | null)[]; putts: (number | null)[]; trackPutts: boolean };
export type Queued = { id: string; user: string; member: string; draft: Draft; error?: string };
type Data = { meId: string; league: { name: string; timezone: string }; members: Member[]; seasons: Season[]; season: Season | null; nines: Nine[]; brackets: Bracket[]; inBracket: Record<string, string>; rounds: Round[]; standings: Standing[]; news: News[]; requests: HcpRequest[] };
type Phase = 'loading' | 'signedOut' | 'notOnList' | 'offline' | 'ready';
type Ctx = { phase: Phase; note: string; stale: boolean; data: Data | null; me: Member | null; queue: Queued[]; refresh: () => Promise<void>; send: (q: Omit<Queued, 'user'>) => Promise<'sent' | 'saved'>; unqueue: (id: string) => Promise<void>; signOut: () => Promise<void> };
const C = createContext<Ctx>(null as unknown as Ctx);
export const useLeague = () => useContext(C);
/** For screens that only show once the league is loaded. */
export const useData = () => { const c = useContext(C); return { ...c, data: c.data as Data, me: c.me as Member }; };

async function allRounds(season: string) {
  const out: Round[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await ok<Round[]>(supabase.from('rounds').select('*').eq('season_id', season).order('id').range(from, from + 999) as never);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}
async function fetchAll(meId: string): Promise<Data> {
  const q = <T,>(p: unknown) => ok<T>(p as never);
  const [league, members, seasons, nines, news, requests] = await Promise.all([
    q<Data['league']>(supabase.from('league').select('name,timezone').single()),
    q<Member[]>(supabase.from('members').select('*').order('name')),
    q<Season[]>(supabase.from('seasons').select('*').order('start_date', { ascending: false })),
    q<Nine[]>(supabase.from('nines').select('*').order('course_name').order('nine_name').order('tee_name')),
    q<News[]>(supabase.from('announcements').select('id,body,created_at').is('removed_at', null).order('created_at', { ascending: false }).limit(50)),
    q<HcpRequest[]>(supabase.from('handicap_requests').select('id,member_id,new_index').eq('status', 'pending').order('created_at')),
  ]);
  const season = seasons.find((s) => s.status === 'active') ?? seasons.find((s) => s.status === 'complete') ?? null;
  const [brackets, bm, rounds, standings] = season ? await Promise.all([
    q<Bracket[]>(supabase.from('brackets').select('*').eq('season_id', season.id).order('position')),
    q<{ member_id: string; bracket_id: string }[]>(supabase.from('bracket_members').select('member_id,bracket_id').eq('season_id', season.id)),
    allRounds(season.id),
    rpc<Standing[]>('season_standings', { p_season: season.id }),
  ]) : [[], [], [], []];
  return { meId, league, members, seasons, season, nines, brackets, inBracket: Object.fromEntries(bm.map((x) => [x.member_id, x.bracket_id])), rounds, standings, news, requests };
}
const read = async <T,>(k: string): Promise<T | null> => { try { const s = await AsyncStorage.getItem(k); return s ? JSON.parse(s) : null; } catch { return null; } };
export const store = { read, write: (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v)), drop: (k: string) => AsyncStorage.removeItem(k) };

const post = (q: Queued, me: string) => rpc('submit_round', { p_id: q.id, p_nine: q.draft.nine, p_played_on: q.draft.day, p_holes: q.draft.holes, p_attester: q.draft.partner, p_putts: q.draft.trackPutts ? q.draft.putts : null, p_member: q.member === me ? null : q.member });

export function LeagueProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>('loading');
  const [note, setNote] = useState('');
  const [stale, setStale] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [queue, setQueue] = useState<Queued[]>([]);
  const user = useRef<string | null>(null), run = useRef(0), flushing = useRef(false), meId = useRef(''), shown = useRef(false);

  useEffect(() => {
    // Start from the last person signed in, so the app opens at a course with no signal.
    let known = false;
    const last = read<string>('lastUser').then((u) => { if (u && !known) setUid(u); return u; });
    supabase.auth.getSession().then(async ({ data: d, error }) => { const u = await last; if (!known) setUid(d.session?.user.id ?? (error ? u : null)); }).catch(() => {});
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (s) { known = true; setUid(s.user.id); store.write('lastUser', s.user.id); }
      else if (e === 'SIGNED_OUT') { known = true; setUid(null); store.drop('lastUser'); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const saveQueue = useCallback(async (f: (q: Queued[]) => Queued[]) => {
    const next = f((await read<Queued[]>('queue')) ?? []);
    await store.write('queue', next);
    setQueue(next.filter((x) => x.user === user.current));
  }, []);
  const flush = useCallback(async () => {
    if (flushing.current || !user.current) return;
    flushing.current = true;
    try {
      for (const q of ((await read<Queued[]>('queue')) ?? []).filter((x) => x.user === user.current && !x.error)) {
        try { await post(q, meId.current); await saveQueue((l) => l.filter((x) => x.id !== q.id)); }
        catch (e) { if (e instanceof NetError) break; await saveQueue((l) => l.map((x) => (x.id === q.id ? { ...x, error: say(e) } : x))); }
      }
    } finally { flushing.current = false; }
  }, [saveQueue]);

  const refresh = useCallback(async () => {
    const u = user.current, n = ++run.current;
    if (!u) return;
    const mine = () => user.current === u && run.current === n;
    let joined = false;
    try {
      const id = await rpc<string>('claim_membership');
      if (!mine()) return;
      joined = true; meId.current = id;
      await flush();
      const d = await fetchAll(id);
      if (!mine()) return;
      shown.current = true; setData(d); setStale(false); setNote(''); setPhase('ready');
      await store.write('cache:' + u, d);
    } catch (e) {
      if (!mine()) return;
      if (!(e instanceof NetError) && !joined) { setNote(say(e)); setPhase('notOnList'); return; }
      const c = shown.current ? null : await read<Data>('cache:' + u);
      if (!mine()) return;
      if (c) { meId.current = c.meId; shown.current = true; setData(c); }
      if (shown.current) { setStale(true); setPhase('ready'); } else { setNote(say(e)); setPhase('offline'); }
    }
  }, [flush]);

  useEffect(() => {
    if (uid === undefined) return;
    user.current = uid; run.current++; shown.current = false; setData(null); setQueue([]);
    if (!uid) { setPhase('signedOut'); return; }
    setPhase('loading'); saveQueue((q) => q);
    // Show what this phone already has, then update it.
    read<Data>('cache:' + uid).then((c) => { if (c && user.current === uid && !shown.current) { meId.current = c.meId; shown.current = true; setData(c); setPhase('ready'); } });
    refresh();
    let t: ReturnType<typeof setTimeout>;
    const soon = () => { clearTimeout(t); t = setTimeout(refresh, 600); };
    const ch = supabase.channel('league');
    for (const table of ['rounds', 'seasons', 'announcements']) ch.on('postgres_changes', { event: '*', schema: 'public', table }, soon);
    ch.subscribe();
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') soon(); });
    const retry = setInterval(async () => { if (((await read<Queued[]>('queue')) ?? []).some((q) => q.user === uid && !q.error)) refresh(); }, 30000);
    return () => { clearTimeout(t); clearInterval(retry); a.remove(); supabase.removeChannel(ch); };
  }, [uid, refresh, saveQueue]);

  const send = useCallback(async (q: Omit<Queued, 'user'>) => {
    const full = { ...q, user: user.current as string };
    // Saved before sending, so a dropped signal or closed app can't lose the round.
    await saveQueue((l) => [...l, full]);
    try { await post(full, meId.current); }
    catch (e) { if (e instanceof NetError) { setStale(true); return 'saved' as const; } await saveQueue((l) => l.filter((x) => x.id !== q.id)); throw e; }
    await saveQueue((l) => l.filter((x) => x.id !== q.id));
    await refresh();
    return 'sent' as const;
  }, [refresh, saveQueue]);
  const unqueue = useCallback((id: string) => saveQueue((l) => l.filter((x) => x.id !== id)), [saveQueue]);
  const signOut = useCallback(async () => { if (user.current) await store.drop('cache:' + user.current); await supabase.auth.signOut({ scope: 'local' }); }, []);

  const me = useMemo(() => data?.members.find((m) => m.id === data.meId) ?? null, [data]);
  return <C.Provider value={{ phase, note, stale, data, me, queue, refresh, send, unqueue, signOut }}>{children}</C.Provider>;
}
