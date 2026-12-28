-- Joining: a signed-in person is matched to the member whose verified email the commissioner entered.
create function public.claim_membership() returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); m public.members; e text;
begin
  if u is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into m from public.members where user_id = u;
  if found then
    if not m.active then raise exception 'Your membership is inactive. Ask the commissioner.' using errcode = '42501'; end if;
    return m.id;
  end if;
  select lower(email) into e from auth.users where id = u and email_confirmed_at is not null;
  select x.* into m from public.members x join public.member_emails y on y.member_id = x.id where lower(y.email) = e and x.active for update of x;
  if not found or m.user_id is not null then raise exception 'This email isn''t on the league list. Ask the commissioner to add you.' using errcode = '42501'; end if;
  update public.members set user_id = u where id = m.id;
  return m.id;
end $$;

create function public.save_member(p_id uuid, p_name text, p_email text, p_handicap_index numeric, p_ghin text default null, p_active boolean default true, p_is_commissioner boolean default false) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; old public.members; old_email text; em text := nullif(lower(btrim(p_email)), '');
begin
  perform private.need_commissioner();
  if p_id is null then
    insert into public.members(name, ghin, handicap_index, active, is_commissioner) values (btrim(p_name), nullif(btrim(p_ghin), ''), p_handicap_index, p_active, p_is_commissioner) returning id into v_id;
    perform private.log('Added ' || btrim(p_name), v_id);
  else
    perform 1 from public.members where is_commissioner order by id for update;
    select * into old from public.members where id = p_id for update;
    if not found then raise exception 'Member not found.'; end if;
    v_id := p_id;
    if old.is_commissioner and old.active and not (p_is_commissioner and p_active)
       and not exists (select 1 from public.members where is_commissioner and active and user_id is not null and id <> p_id)
    then raise exception 'The league needs at least one active commissioner.'; end if;
    update public.members set name = btrim(p_name), ghin = nullif(btrim(p_ghin), ''), handicap_index = p_handicap_index, active = p_active, is_commissioner = p_is_commissioner where id = p_id;
    perform private.log('Updated ' || btrim(p_name), v_id, to_jsonb(old) - 'user_id' - 'created_at', (select to_jsonb(m) - 'user_id' - 'created_at' from public.members m where m.id = p_id));
  end if;
  select email into old_email from public.member_emails where member_id = v_id;
  if em is distinct from lower(old_email) then
    if v_id = private.my_member_id() then raise exception 'You can''t change your own sign-in email here.'; end if;
    if em is null then delete from public.member_emails where member_id = v_id;
    else insert into public.member_emails values (v_id, em) on conflict (member_id) do update set email = excluded.email; end if;
    update public.members set user_id = null where id = v_id;
  end if;
  return v_id;
exception when unique_violation then raise exception 'Another member already has that name or email.';
end $$;

create function public.update_my_ghin(p_ghin text) returns void language plpgsql security definer set search_path = '' as $$
declare m uuid := private.need_member();
begin update public.members set ghin = nullif(btrim(p_ghin), '') where id = m; end $$;
create function public.request_handicap(p_new_index numeric) returns uuid language plpgsql security definer set search_path = '' as $$
declare m uuid := private.need_member(); r uuid;
begin
  perform 1 from public.members where id = m for update;
  update public.handicap_requests set status = 'replaced', decided_at = now() where member_id = m and status = 'pending';
  insert into public.handicap_requests(member_id, new_index) values (m, p_new_index) returning id into r; return r;
end $$;
create function public.decide_handicap(p_request uuid, p_approve boolean) returns void language plpgsql security definer set search_path = '' as $$
declare q public.handicap_requests; old numeric; n text;
begin
  perform private.need_commissioner();
  if p_approve is null then raise exception 'Choose approve or decline.'; end if;
  update public.handicap_requests set status = case when p_approve then 'approved' else 'declined' end, decided_at = now() where id = p_request and status = 'pending' returning * into q;
  if not found then raise exception 'That request was already handled.'; end if;
  select handicap_index, name into old, n from public.members where id = q.member_id for update;
  if p_approve then update public.members set handicap_index = q.new_index where id = q.member_id; end if;
  perform private.log(format('%s %s''s handicap change from %s to %s', case when p_approve then 'Approved' else 'Declined' end, n, coalesce(old::text, 'none'), q.new_index), q.member_id);
end $$;

-- Accepts the card's own hole handicaps (1-18 or 1-9) and ranks them 1-9.
create function public.save_nine(p_id uuid, p_course text, p_nine text, p_tee text, p_rating numeric, p_slope integer, p_pars integer[], p_hole_handicaps integer[], p_active boolean default true) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; si smallint[];
begin
  perform private.need_commissioner();
  if cardinality(p_hole_handicaps) is distinct from 9 or (select count(distinct x) from unnest(p_hole_handicaps) x) <> 9 then raise exception 'Enter 9 different hole handicaps.'; end if;
  select array_agg(r::smallint order by o) into si from (select o, rank() over (order by x) r from unnest(p_hole_handicaps) with ordinality t(x, o)) z;
  if p_id is null then insert into public.nines(course_name, nine_name, tee_name, rating, slope, pars, stroke_index, active) values (btrim(p_course), btrim(p_nine), btrim(p_tee), p_rating, p_slope, p_pars, si, p_active) returning id into v;
  else update public.nines set course_name = btrim(p_course), nine_name = btrim(p_nine), tee_name = btrim(p_tee), rating = p_rating, slope = p_slope, pars = p_pars, stroke_index = si, active = p_active where id = p_id returning id into v;
    if v is null then raise exception 'Course not found.'; end if; end if;
  perform private.log(format('Saved %s, %s, %s tees', btrim(p_course), btrim(p_nine), btrim(p_tee)), v); return v;
end $$;

create function public.save_season(p_id uuid, p_name text, p_start_date date, p_weeks integer default 20, p_rounds_needed integer default 15, p_grace_days integer default 2) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; old public.seasons;
begin
  perform private.need_commissioner();
  if p_weeks not between 1 and 52 then raise exception 'Weeks must be between 1 and 52.'; end if;
  if p_rounds_needed not between 1 and p_weeks then raise exception 'Rounds needed must be between 1 and the number of weeks.'; end if;
  if p_id is null then insert into public.seasons(name, start_date, weeks, rounds_needed, grace_days) values (btrim(p_name), p_start_date, p_weeks, p_rounds_needed, p_grace_days) returning id into v;
    perform private.log('Created season ' || btrim(p_name), v);
  else
    select * into old from public.seasons where id = p_id for update;
    if not found then raise exception 'Season not found.'; end if;
    if old.start_date <> p_start_date and exists (select 1 from public.rounds where season_id = p_id) then raise exception 'The start date can''t change once rounds are posted.'; end if;
    update public.seasons set name = btrim(p_name), start_date = p_start_date, weeks = p_weeks, rounds_needed = p_rounds_needed, grace_days = p_grace_days where id = p_id; v := p_id;
    perform private.log(format('Season settings: %s weeks, %s rounds needed (was %s and %s)', p_weeks, p_rounds_needed, old.weeks, old.rounds_needed), v, to_jsonb(old), (select to_jsonb(s) from public.seasons s where s.id = v));
  end if; return v;
end $$;
create function public.set_season_status(p_season uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_commissioner();
  update public.seasons set status = p_status where id = p_season;
  if not found then raise exception 'Season not found.'; end if;
  perform private.log('Season marked ' || p_status, p_season);
exception when unique_violation then raise exception 'Another season is already active. Complete it first.';
end $$;

-- Full list of brackets in order: [{"id":"..." or null,"name":"A"}]. Ones left out are removed.
create function public.set_brackets(p_season uuid, p_brackets jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare b jsonb; i int := 0; keep uuid[] := '{}'; v uuid;
begin
  perform private.need_commissioner();
  perform 1 from public.seasons where id = p_season for update;
  if not found then raise exception 'Season not found.'; end if;
  if jsonb_typeof(p_brackets) is distinct from 'array' or jsonb_array_length(p_brackets) > 16 then raise exception 'Use between 0 and 16 brackets.'; end if;
  delete from public.brackets where season_id = p_season and id not in (select (x->>'id')::uuid from jsonb_array_elements(p_brackets) x where x->>'id' is not null);
  update public.brackets set name = left(id::text, 30) where season_id = p_season;
  for b in select * from jsonb_array_elements(p_brackets) loop
    i := i + 1;
    if b->>'id' is not null then update public.brackets set name = btrim(b->>'name'), position = i where id = (b->>'id')::uuid and season_id = p_season returning id into v; if v is null then raise exception 'Bracket not found.'; end if;
    else insert into public.brackets(season_id, name, position) values (p_season, btrim(b->>'name'), i); end if;
    v := null;
  end loop;
  perform private.log('Brackets set: ' || coalesce((select string_agg(name, ', ' order by position) from public.brackets where season_id = p_season), 'none'), p_season);
exception when unique_violation then raise exception 'Each bracket needs its own name.';
end $$;
create function public.assign_bracket(p_season uuid, p_member uuid, p_bracket uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_commissioner();
  if p_bracket is null then delete from public.bracket_members where season_id = p_season and member_id = p_member;
  else insert into public.bracket_members(season_id, member_id, bracket_id) values (p_season, p_member, p_bracket) on conflict (season_id, member_id) do update set bracket_id = excluded.bracket_id; end if;
  perform private.log(format('%s moved to %s', (select name from public.members where id = p_member), coalesce((select name from public.brackets where id = p_bracket), 'no bracket')), p_member);
end $$;

-- The app makes the id, so a round saved without signal can be sent twice safely.
create function public.submit_round(p_id uuid, p_nine uuid, p_played_on date, p_holes integer[], p_attester uuid, p_putts integer[] default null, p_member uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_member(); who uuid := coalesce(p_member, me); s public.seasons; n public.nines; m public.members; w int; prior public.rounds;
begin
  if who <> me then perform private.need_commissioner(); end if;
  if p_id is null then raise exception 'Round id is missing.'; end if;
  select * into prior from public.rounds where id = p_id;
  if found then if prior.member_id = who then return p_id; end if; raise exception 'That round id is already used.'; end if;
  select * into s from public.seasons where status = 'active' for share;
  if not found then raise exception 'There is no active season.'; end if;
  select * into m from public.members where id = who and active;
  if not found then raise exception 'That player isn''t active.'; end if;
  if m.handicap_index is null then raise exception 'A handicap index is needed before posting.'; end if;
  select * into n from public.nines where id = p_nine and active;
  if not found then raise exception 'Choose a course.'; end if;
  if p_attester is null or p_attester = who then raise exception 'Choose the BFA who played with you.'; end if;
  if not exists (select 1 from public.members where id = p_attester and active) then raise exception 'Your playing partner must be an active member.'; end if;
  if p_played_on is null or p_played_on > private.today() then raise exception 'Check the date of the round.'; end if;
  w := floor((p_played_on - s.start_date) / 7.0)::int + 1;
  if w < 1 or w > s.weeks then raise exception 'That date is outside the season.'; end if;
  if who = me and not private.is_commissioner() and private.today() > s.start_date + w * 7 - 1 + s.grace_days then raise exception 'The deadline for week % has passed. Ask the commissioner to post it.', w; end if;
  if cardinality(p_holes) is distinct from 9 or array_position(p_holes, null) is not null then raise exception 'Enter all 9 holes.'; end if;
  if p_putts is not null and (cardinality(p_putts) <> 9 or array_position(p_putts, null) is not null) then raise exception 'Enter putts for all 9 holes, or turn putts off.'; end if;
  if p_putts is not null and exists (select 1 from generate_series(1, 9) i where p_putts[i] >= p_holes[i]) then raise exception 'Putts can''t be as many as the hole score.'; end if;
  insert into public.rounds(id, season_id, member_id, week, played_on, nine_id, handicap_index, course_handicap, holes, putts, attester_id)
  values (p_id, s.id, who, w, p_played_on, n.id, m.handicap_index, private.course_handicap(m.handicap_index, n.slope, n.rating, (select sum(x) from unnest(n.pars) x)::int), p_holes, p_putts, p_attester);
  if who <> me then perform private.log(format('Posted week %s round for %s', w, m.name), p_id); end if;
  return p_id;
exception when unique_violation then
  if exists (select 1 from public.rounds where id = p_id and member_id = who) then return p_id; end if;
  raise exception 'A round is already posted for that week.';
end $$;
create function public.withdraw_round(p_round uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_member();
begin
  update public.rounds set status = 'void', status_note = 'Withdrawn by player' where id = p_round and member_id = me and status = 'pending';
  if not found then raise exception 'Only your own round that is waiting for an attest can be withdrawn.'; end if;
end $$;

-- p_note is required when sending back, or when the commissioner steps in for the partner.
create function public.attest_round(p_round uuid, p_approve boolean, p_note text default null) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_member(); r public.rounds; note text := nullif(btrim(p_note), ''); pn text;
begin
  if p_approve is null then raise exception 'Choose attest or send back.'; end if;
  select * into r from public.rounds where id = p_round for update;
  if not found or r.status <> 'pending' then raise exception 'That round isn''t waiting for an attest.'; end if;
  if r.member_id = me then raise exception 'You can''t attest your own round.' using errcode = '42501'; end if;
  if r.attester_id <> me then
    if not private.is_commissioner() then raise exception 'Only the playing partner can attest this round.' using errcode = '42501'; end if;
    if note is null then raise exception 'Add a reason for stepping in.'; end if;
  end if;
  if not p_approve and note is null then raise exception 'Say why you''re sending it back.'; end if;
  update public.rounds set status = case when p_approve then 'attested' else 'returned' end, status_note = note, attested_at = case when p_approve then now() end where id = p_round;
  select name into pn from public.members where id = r.member_id;
  perform private.log(format('%s %s''s week %s round, %s gross%s', case when p_approve then 'Attested' else 'Sent back' end, pn, r.week, r.gross, case when r.attester_id <> me then ' (commissioner: ' || note || ')' else '' end), p_round);
end $$;
create function public.correct_round(p_round uuid, p_holes integer[], p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.rounds; g int; why text := nullif(btrim(p_reason), '');
begin
  perform private.need_commissioner();
  if why is null then raise exception 'Add a reason for the correction.'; end if;
  if cardinality(p_holes) is distinct from 9 or array_position(p_holes, null) is not null then raise exception 'Enter all 9 holes.'; end if;
  select * into r from public.rounds where id = p_round and status in ('pending','attested') for update;
  if not found then raise exception 'Round not found.'; end if;
  update public.rounds set holes = p_holes where id = p_round returning gross into g;
  perform private.log(format('%s, week %s: %s corrected to %s. %s', (select name from public.members where id = r.member_id), r.week, r.gross, g, why), p_round, jsonb_build_object('holes', r.holes), jsonb_build_object('holes', p_holes));
end $$;
create function public.void_round(p_round uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.rounds; why text := nullif(btrim(p_reason), '');
begin
  perform private.need_commissioner();
  if why is null then raise exception 'Add a reason.'; end if;
  update public.rounds set status = 'void', status_note = why where id = p_round and status in ('pending','attested') returning * into r;
  if not found then raise exception 'Round not found.'; end if;
  perform private.log(format('Removed %s''s week %s round. %s', (select name from public.members where id = r.member_id), r.week, why), p_round);
end $$;

create function public.post_announcement(p_body text) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_commissioner(); v uuid;
begin insert into public.announcements(body, created_by) values (btrim(p_body), me) returning id into v; return v; end $$;
create function public.remove_announcement(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.need_commissioner(); update public.announcements set removed_at = now() where id = p_id and removed_at is null; end $$;

-- Standings: average of each player's best rounds_needed attested nets; out once the number can't be reached.
create function public.season_standings(p_season uuid, p_bracket uuid default null)
returns table (place bigint, member_id uuid, name text, bracket_id uuid, attested int, counting int, net_total int, net_average numeric, qualified boolean, short_by int, still_possible int, disqualified boolean)
language sql stable security invoker set search_path = '' as $$
  with s as (select * from public.seasons where id = p_season),
  live as (select r.member_id, r.week, r.status, r.net, case when r.status = 'attested' then row_number() over (partition by r.member_id, r.status order by r.net, r.week) end rn
           from public.rounds r, s where r.season_id = s.id and r.week <= s.weeks and r.status in ('pending','attested')),
  open_weeks as (select w from s, generate_series(1, s.weeks) w where s.status <> 'complete' and private.today() <= s.start_date + w * 7 - 1 + s.grace_days),
  t as (select m.id, m.name, bm.bracket_id, s.rounds_needed need,
      (select count(*)::int from live l where l.member_id = m.id and l.status = 'attested') att,
      (select count(*)::int from live l where l.member_id = m.id and l.rn <= s.rounds_needed) cnt,
      (select sum(l.net)::int from live l where l.member_id = m.id and l.rn <= s.rounds_needed) tot,
      (select count(*)::int from live l where l.member_id = m.id and l.status = 'pending' and s.status <> 'complete')
        + (select count(*)::int from open_weeks o where not exists (select 1 from live l where l.member_id = m.id and l.week = o.w)) poss
    from s cross join public.members m left join public.bracket_members bm on bm.season_id = s.id and bm.member_id = m.id
    where m.active and (p_bracket is null or bm.bracket_id = p_bracket)),
  u as (select *, need - att > poss as dq, tot::numeric / nullif(cnt, 0) as av from t)
  select case when not dq and cnt > 0 then rank() over (partition by dq order by av nulls last) end, id, u.name, u.bracket_id, att, cnt, tot, round(av, 2), att >= need, greatest(need - att, 0), poss, dq
  from u order by dq, av nulls last, u.name
$$;
create function public.week_low_rounds(p_season uuid, p_week integer) returns table (member_id uuid, name text, net smallint, gross smallint) language sql stable security invoker set search_path = '' as $$
  select x.member_id, x.name, x.net, x.gross from (select r.member_id, m.name, r.net, r.gross, rank() over (order by r.net) k from public.rounds r join public.members m on m.id = r.member_id
    where r.season_id = p_season and r.week = p_week and r.status = 'attested') x where k = 1 order by x.name
$$;
grant execute on function private.today() to authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop; end $$;
do $$ begin if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.rounds, public.announcements, public.seasons; end if; end $$;
