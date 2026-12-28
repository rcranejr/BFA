-- BFA league: season core. Members read; every write goes through a checked function.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;
create schema private;
grant usage on schema private to authenticated;

create table public.league (
  id boolean primary key default true check (id),
  name text not null default 'BFA' check (length(btrim(name)) between 1 and 60),
  timezone text not null default 'America/New_York'
);
insert into public.league default values;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null check (length(btrim(name)) between 1 and 40),
  ghin text check (ghin ~ '^[0-9]{5,12}$'),
  handicap_index numeric(3,1) check (handicap_index between -10 and 54),
  is_commissioner boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index members_name_key on public.members (lower(btrim(name)));
-- Email kept apart so members cannot read each other's.
create table public.member_emails (
  member_id uuid primary key references public.members(id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);
create unique index member_emails_email_key on public.member_emails (lower(email));

create table public.nines (
  id uuid primary key default gen_random_uuid(),
  course_name text not null check (length(btrim(course_name)) between 1 and 80),
  nine_name text not null check (length(btrim(nine_name)) between 1 and 40),
  tee_name text not null check (length(btrim(tee_name)) between 1 and 40),
  rating numeric(3,1) not null check (rating between 20 and 45),
  slope smallint not null check (slope between 55 and 155),
  pars smallint[] not null check (cardinality(pars) = 9 and 3 <= all(pars) and 6 >= all(pars)),
  stroke_index smallint[] not null check (cardinality(stroke_index) = 9 and stroke_index @> '{1,2,3,4,5,6,7,8,9}'::smallint[]),
  active boolean not null default true,
  unique (course_name, nine_name, tee_name)
);

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 60),
  start_date date not null,
  weeks smallint not null default 20 check (weeks between 1 and 52),
  rounds_needed smallint not null default 15,
  grace_days smallint not null default 2 check (grace_days between 0 and 7),
  status text not null default 'draft' check (status in ('draft','active','complete')),
  created_at timestamptz not null default now(),
  check (rounds_needed between 1 and weeks)
);
create unique index one_active_season on public.seasons (status) where status = 'active';

create table public.brackets (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 30),
  position smallint not null,
  unique (id, season_id)
);
create unique index brackets_name_key on public.brackets (season_id, lower(btrim(name)));
create table public.bracket_members (
  season_id uuid not null,
  member_id uuid not null references public.members(id) on delete cascade,
  bracket_id uuid not null,
  primary key (season_id, member_id),
  foreign key (bracket_id, season_id) references public.brackets(id, season_id) on delete cascade
);
create index on public.bracket_members (bracket_id, season_id);
create index on public.bracket_members (member_id);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id),
  member_id uuid not null references public.members(id),
  week smallint not null check (week >= 1),
  played_on date not null,
  nine_id uuid not null references public.nines(id),
  handicap_index numeric(3,1) not null,
  course_handicap smallint not null,
  holes smallint[] not null check (cardinality(holes) = 9 and 1 <= all(holes) and 20 >= all(holes)),
  putts smallint[] check (putts is null or (cardinality(putts) = 9 and 0 <= all(putts) and 12 >= all(putts))),
  gross smallint not null generated always as (holes[1]+holes[2]+holes[3]+holes[4]+holes[5]+holes[6]+holes[7]+holes[8]+holes[9]) stored,
  net smallint not null generated always as (holes[1]+holes[2]+holes[3]+holes[4]+holes[5]+holes[6]+holes[7]+holes[8]+holes[9]-course_handicap) stored,
  attester_id uuid not null references public.members(id),
  status text not null default 'pending' check (status in ('pending','attested','returned','void')),
  status_note text,
  submitted_at timestamptz not null default now(),
  attested_at timestamptz,
  check (attester_id <> member_id)
);
-- One live round per player per week.
create unique index rounds_one_per_week on public.rounds (season_id, member_id, week) where status in ('pending','attested');
create index on public.rounds (member_id);
create index on public.rounds (attester_id, status);
create index on public.rounds (nine_id);

create table public.handicap_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id),
  new_index numeric(3,1) not null check (new_index between -10 and 54),
  status text not null default 'pending' check (status in ('pending','approved','declined','replaced')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index one_open_handicap_request on public.handicap_requests (member_id) where status = 'pending';
create index on public.handicap_requests (member_id);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  body text not null check (length(btrim(body)) between 1 and 500),
  created_by uuid not null references public.members(id),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);
create index on public.announcements (created_by);
create table public.change_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid references public.members(id),
  summary text not null,
  entity_id uuid,
  before jsonb,
  after jsonb
);
create index on public.change_log (actor_id);
create index on public.change_log (at desc);

-- Who is asking
create function private.my_member_id() returns uuid language sql stable security definer set search_path = '' as
$$ select id from public.members where user_id = (select auth.uid()) and active $$;
create function private.is_commissioner() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and active and is_commissioner) $$;
grant execute on function private.my_member_id(), private.is_commissioner() to authenticated;
create function private.need_member() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare m uuid := private.my_member_id();
begin if m is null then raise exception 'You need to be an active league member.' using errcode = '42501'; end if; return m; end $$;
create function private.need_commissioner() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin if not private.is_commissioner() then raise exception 'Only the commissioner can do that.' using errcode = '42501'; end if; return private.my_member_id(); end $$;
create function private.today() returns date language sql stable security definer set search_path = '' as
$$ select (now() at time zone l.timezone)::date from public.league l $$;
create function private.log(p_summary text, p_entity uuid default null, p_before jsonb default null, p_after jsonb default null) returns void language sql security definer set search_path = '' as
$$ insert into public.change_log(actor_id, summary, entity_id, before, after) values (private.my_member_id(), p_summary, p_entity, p_before, p_after) $$;
-- WHS 9-hole course handicap: half the index (to 0.1) x slope/113 + (rating - par)
create function private.course_handicap(p_index numeric, p_slope integer, p_rating numeric, p_par integer) returns smallint language sql immutable set search_path = '' as
$$ select floor(round(p_index / 2, 1) * p_slope / 113.0 + (p_rating - p_par) + 0.5)::smallint $$;

do $$ declare t text; begin
  foreach t in array array['league','members','member_emails','nines','seasons','brackets','bracket_members','rounds','handicap_requests','announcements','change_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['league','members','nines','seasons','brackets','bracket_members','rounds','announcements','change_log'] loop
    execute format('create policy "members read" on public.%I for select to authenticated using ((select private.my_member_id()) is not null)', t);
  end loop;
end $$;
create policy "own or commissioner" on public.member_emails for select to authenticated using (member_id = (select private.my_member_id()) or (select private.is_commissioner()));
create policy "own or commissioner" on public.handicap_requests for select to authenticated using (member_id = (select private.my_member_id()) or (select private.is_commissioner()));
