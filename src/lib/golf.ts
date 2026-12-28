export type Member = { id: string; user_id: string | null; name: string; ghin: string | null; handicap_index: number | null; is_commissioner: boolean; active: boolean };
export type Nine = { id: string; course_name: string; nine_name: string; tee_name: string; rating: number; slope: number; pars: number[]; stroke_index: number[]; active: boolean };
export type Season = { id: string; name: string; start_date: string; weeks: number; rounds_needed: number; grace_days: number; status: 'draft' | 'active' | 'complete' };
export type Round = { id: string; season_id: string; member_id: string; week: number; played_on: string; nine_id: string; course_handicap: number; holes: number[]; putts: number[] | null; gross: number; net: number; attester_id: string; status: 'pending' | 'attested' | 'returned' | 'void'; status_note: string | null; submitted_at: string };
export type Standing = { place: number | null; member_id: string; name: string; bracket_id: string | null; attested: number; counting: number; net_total: number | null; net_average: number | null; qualified: boolean; short_by: number; still_possible: number; disqualified: boolean };
export type Bracket = { id: string; season_id: string; name: string; position: number };
export type News = { id: string; body: string; created_at: string };
export type HcpRequest = { id: string; member_id: string; new_index: number };

export const sum = (a: (number | null)[]) => a.reduce<number>((x, y) => x + (y ?? 0), 0);
/** Same whole-number arithmetic as private.course_handicap in the database. */
export function courseHandicap(index: number, n: Nine) {
  const i = Math.round(index * 10), half = Math.sign(i) * Math.floor((Math.abs(i) + 1) / 2);
  return Math.floor((half * n.slope + 113 * (Math.round(n.rating * 10) - sum(n.pars) * 10) + 565) / 1130);
}
export const shotsOn = (h: number, si: number) => Math.floor(h / 9) + (si <= ((h % 9) + 9) % 9 ? 1 : 0);
export const nineName = (n?: Nine) => (n ? `${n.course_name}, ${n.nine_name} (${n.tee_name})` : 'Course');

// Dates are plain YYYY-MM-DD strings; UTC is used only for day arithmetic.
const ms = (d: string) => Date.parse(d + 'T00:00:00Z');
export const addDays = (d: string, n: number) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10);
export const today = (tz = 'America/New_York') => {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  } catch {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
};
export const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && new Date(ms(d)).toISOString().slice(0, 10) === d;
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDate = (d: string) => { const x = new Date(ms(d)); return `${DAY[x.getUTCDay()]}, ${MON[x.getUTCMonth()]} ${x.getUTCDate()}`; };
export const weekOf = (s: Season, d: string) => Math.floor((ms(d) - ms(s.start_date)) / 6048e5) + 1;
export const live = (r: Round) => r.status === 'pending' || r.status === 'attested';
/** Days this player can still post for: open weeks without a live round, newest first. */
export function openDays(s: Season, now: string, taken: Set<number>, anyWeek = false) {
  const out: string[] = [];
  for (let d = now; d >= s.start_date && (anyWeek || out.length < 14); d = addDays(d, -1)) {
    const w = weekOf(s, d);
    if (!anyWeek && now > addDays(s.start_date, w * 7 - 1 + s.grace_days)) break;
    if (w <= s.weeks && !taken.has(w)) out.push(d);
  }
  return out;
}
export function countingIds(rounds: Round[], s: Season) {
  return new Set(rounds.filter((r) => r.status === 'attested' && r.week <= s.weeks).sort((a, b) => a.net - b.net || a.week - b.week).slice(0, s.rounds_needed).map((r) => r.id));
}
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const parseIndex = (t: string) => { const s = t.trim(), n = Number(s.replace(/^\+/, '')); if (!/^[+-]?\d{1,2}(\.\d)?$/.test(s) || n > 54 || (/^[+-]/.test(s) && Math.abs(n) > 10)) throw new Error('Enter a handicap index like 12.4, or +1.2 for a plus handicap.'); return s.startsWith('+') ? -n : n; };
export const showIndex = (n: number | null) => (n === null ? '–' : Number(n) < 0 ? '+' + (-n).toFixed(1) : Number(n).toFixed(1));
