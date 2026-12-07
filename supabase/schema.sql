-- ============================================================================
-- IEEE Society: The Broken App Escape Room ("CASE #404: The Rogue Intern")
-- Complete Supabase PostgreSQL Schema, RLS Policies, Realtime & RPCs
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Tables
create table if not exists public.event_config (
  id integer primary key default 1 check (id = 1),
  phase text not null default 'briefing' check (phase in ('briefing', 'active', 'paused', 'debrief')),
  duration_seconds integer not null default 3600 check (duration_seconds > 0),
  remaining_seconds integer not null default 3600 check (remaining_seconds >= 0),
  started_at bigint,
  running boolean not null default false,
  require_mentor_pin boolean not null default false,
  ai_proctor_mode text not null default 'off' check (ai_proctor_mode in ('off', 'smart', 'continuous')),
  strict_lockdown boolean not null default true,
  latest_broadcast jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.event_secrets (
  id integer primary key default 1 check (id = 1),
  admin_pin text not null default 'IEEE2026',
  mentor_pin text not null default 'HINT404'
);

create table if not exists public.teams (
  id text primary key,
  code text unique not null,
  name text not null,
  secret_code text not null default '',
  members text[] not null default '{}',
  current_room integer not null default 1 check (current_room between 1 and 5),
  cleared_rooms jsonb not null default '{}'::jsonb,
  hint_tokens integer not null default 3 check (hint_tokens between -10 and 5),
  hints_unlocked jsonb not null default '{}'::jsonb,
  joined_at bigint not null,
  finished_at bigint,
  finish_duration_ms bigint,
  last_clear_at bigint,
  victory_flag text,
  ai_offences integer not null default 0,
  disqualified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.activities (
  id text primary key,
  timestamp bigint not null,
  team_id text not null,
  team_name text not null,
  type text not null check (type in ('join', 'clear', 'hint', 'victory', 'admin')),
  message text not null,
  room_id integer
);

create table if not exists public.proctor_events (
  id text primary key,
  timestamp bigint not null,
  team_id text not null,
  team_name text not null,
  type text not null,
  severity text not null check (severity in ('low', 'medium', 'high')),
  detail text not null,
  room_id integer,
  detected_tool text
);

create index if not exists idx_activities_timestamp on public.activities (timestamp desc);
create index if not exists idx_proctor_events_timestamp on public.proctor_events (timestamp desc);
create index if not exists idx_proctor_events_team on public.proctor_events (team_id, timestamp desc);
create index if not exists idx_teams_lower_name on public.teams (lower(name));
create index if not exists idx_teams_upper_code on public.teams (upper(code));
create index if not exists idx_teams_leaderboard on public.teams (finished_at, finish_duration_ms asc nulls last, hint_tokens desc, joined_at asc);
create index if not exists idx_teams_finished_partial on public.teams (finish_duration_ms asc, hint_tokens desc) where finished_at is not null;

-- 2. Seed Singleton Rows
insert into public.event_config (id) values (1) on conflict (id) do nothing;
insert into public.event_secrets (id) values (1) on conflict (id) do nothing;

-- 3. Row-Level Security (Read-only public tables; secrets completely hidden)
alter table public.event_config enable row level security;
alter table public.event_secrets enable row level security;
alter table public.teams enable row level security;
alter table public.activities enable row level security;
alter table public.proctor_events enable row level security;

drop policy if exists "Public read event_config" on public.event_config;
create policy "Public read event_config"
  on public.event_config for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read teams" on public.teams;
create policy "Public read teams"
  on public.teams for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read activities" on public.activities;
create policy "Public read activities"
  on public.activities for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read proctor_events" on public.proctor_events;
create policy "Public read proctor_events"
  on public.proctor_events for select
  to anon, authenticated
  using (true);

-- Note: No policies on public.event_secrets => completely inaccessible to anon/authenticated clients.
-- Note: No insert/update/delete policies on any table => all writes must pass through validated RPCs below.

-- 4. Enable Realtime Publication safely
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_config'
  ) then
    alter publication supabase_realtime add table public.event_config;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'teams'
  ) then
    alter publication supabase_realtime add table public.teams;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activities'
  ) then
    alter publication supabase_realtime add table public.activities;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'proctor_events'
  ) then
    alter publication supabase_realtime add table public.proctor_events;
  end if;
end $$;

-- 5. Internal Helper Functions
create or replace function public.now_ms()
returns bigint
language sql
volatile
set search_path = public
as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint;
$$;

create or replace function public.effective_remaining_seconds(cfg public.event_config, p_now bigint)
returns integer
language plpgsql
stable
set search_path = public
as $$
declare
  v_elapsed numeric;
begin
  if not cfg.running or cfg.started_at is null then
    return greatest(0, cfg.remaining_seconds);
  end if;
  v_elapsed := (p_now - cfg.started_at) / 1000.0;
  return greatest(0, round(cfg.remaining_seconds - v_elapsed)::integer);
end;
$$;

create or replace function public.team_to_json(t public.teams)
returns jsonb
language sql
immutable
set search_path = public
as $$
  select jsonb_build_object(
    'id', t.id,
    'code', t.code,
    'name', t.name,
    'members', to_jsonb(t.members),
    'currentRoom', t.current_room,
    'clearedRooms', t.cleared_rooms,
    'hintTokens', t.hint_tokens,
    'hintsUnlocked', t.hints_unlocked,
    'joinedAt', t.joined_at,
    'finishedAt', t.finished_at,
    'finishDurationMs', t.finish_duration_ms,
    'lastClearAt', t.last_clear_at,
    'victoryFlag', t.victory_flag,
    'aiOffences', t.ai_offences,
    'disqualified', t.disqualified
  );
$$;

create or replace function public.assert_admin_pin(p_pin text)
returns public.event_secrets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret public.event_secrets;
begin
  select * into v_secret from public.event_secrets where id = 1;
  if coalesce(trim(p_pin), '') <> v_secret.admin_pin then
    raise exception 'Invalid Chief Inspector Passcode.';
  end if;
  return v_secret;
end;
$$;

-- 6. Public Snapshot RPC
create or replace function public.get_event_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_cfg public.event_config;
  v_rem integer;
  v_teams jsonb;
  v_ranked jsonb;
  v_activities jsonb;
  v_proctor jsonb;
begin
  select * into v_cfg from public.event_config where id = 1;
  if v_cfg.running then
    v_rem := public.effective_remaining_seconds(v_cfg, v_now);
    if v_rem <= 0 then
      update public.event_config
      set remaining_seconds = 0, started_at = null, running = false, updated_at = now()
      where id = 1
      returning * into v_cfg;
    end if;
  end if;

  select coalesce(jsonb_agg(public.team_to_json(t) order by t.joined_at asc), '[]'::jsonb)
  into v_teams
  from public.teams t;

  select coalesce(
    jsonb_agg(
      public.team_to_json(t)
      order by
        t.disqualified asc,
        (t.finished_at is not null) desc,
        coalesce(t.finish_duration_ms, 9223372036854775807) asc,
        (select count(*) from jsonb_object_keys(t.cleared_rooms)) desc,
        t.hint_tokens desc,
        coalesce(t.last_clear_at, t.joined_at) asc
    ),
    '[]'::jsonb
  )
  into v_ranked
  from public.teams t;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'timestamp', a.timestamp,
        'teamId', a.team_id,
        'teamName', a.team_name,
        'type', a.type,
        'message', a.message,
        'roomId', a.room_id
      )
    ),
    '[]'::jsonb
  )
  into v_activities
  from (
    select * from public.activities order by timestamp desc limit 60
  ) a;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'timestamp', p.timestamp,
        'teamId', p.team_id,
        'teamName', p.team_name,
        'type', p.type,
        'severity', p.severity,
        'detail', p.detail,
        'roomId', p.room_id,
        'detectedTool', p.detected_tool
      )
    ),
    '[]'::jsonb
  )
  into v_proctor
  from (
    select * from public.proctor_events order by timestamp desc limit 100
  ) p;

  return jsonb_build_object(
    'phase', v_cfg.phase,
    'timer', jsonb_build_object(
      'durationSeconds', v_cfg.duration_seconds,
      'remainingSeconds', v_cfg.remaining_seconds,
      'startedAt', v_cfg.started_at,
      'running', v_cfg.running
    ),
    'teams', v_teams,
    'rankedTeams', v_ranked,
    'activities', v_activities,
    'proctorEvents', v_proctor,
    'latestBroadcast', v_cfg.latest_broadcast,
    'settings', jsonb_build_object(
      'requireMentorPin', v_cfg.require_mentor_pin,
      'mentorPin', '',
      'aiProctorMode', v_cfg.ai_proctor_mode,
      'strictLockdown', coalesce(v_cfg.strict_lockdown, true)
    ),
    'serverTime', v_now
  );
end;
$$;

-- 7. Squad Registration / Resume RPC
create or replace function public.register_team(
  p_name text default null,
  p_members text[] default '{}',
  p_code text default null,
  p_secret text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_trim_code text := upper(trim(coalesce(p_code, '')));
  v_clean_name text := trim(coalesce(p_name, ''));
  v_clean_secret text := trim(coalesce(p_secret, ''));
  v_team public.teams;
  v_members text[];
  v_new_code text;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i integer;
  v_attempt integer;
  v_act_id text;
begin
  if v_trim_code <> '' then
    select * into v_team from public.teams where upper(code) = v_trim_code limit 1;
    if not found then
      raise exception 'No squad found with Case Code "%".', v_trim_code;
    end if;
    return jsonb_build_object(
      'team', public.team_to_json(v_team),
      'created', false,
      'snapshot', public.get_event_snapshot()
    );
  end if;

  if v_clean_name = '' then
    raise exception 'Team Name is required.';
  end if;

  if length(v_clean_secret) < 2 then
    raise exception 'Team Secret Code must be at least 2 characters.';
  end if;

  select * into v_team from public.teams where lower(name) = lower(v_clean_name) limit 1;
  if found then
    if v_team.secret_code <> '' and lower(v_team.secret_code) <> lower(v_clean_secret) then
      raise exception 'Incorrect Team Secret Code for this team.';
    end if;
    if v_team.secret_code = '' then
      update public.teams set secret_code = v_clean_secret where id = v_team.id returning * into v_team;
    end if;
    return jsonb_build_object(
      'team', public.team_to_json(v_team),
      'created', false,
      'snapshot', public.get_event_snapshot()
    );
  end if;

  select coalesce(array_agg(m), array['Lead Detective'])
  into v_members
  from (
    select trim(x) as m
    from unnest(coalesce(p_members, '{}')) as x
    where trim(x) <> ''
    limit 3
  ) sub;

  if coalesce(array_length(v_members, 1), 0) = 0 then
    v_members := array['Lead Detective'];
  end if;

  for v_attempt in 1..40 loop
    v_new_code := 'DET-';
    for v_i in 1..4 loop
      v_new_code := v_new_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.teams where code = v_new_code);
  end loop;

  v_team.id := 'team_' || v_now::text || '_' || substr(md5(random()::text), 1, 5);
  v_team.code := v_new_code;
  v_team.name := v_clean_name;
  v_team.secret_code := v_clean_secret;
  v_team.members := v_members;
  v_team.current_room := 1;
  v_team.cleared_rooms := '{}'::jsonb;
  v_team.hint_tokens := 3;
  v_team.hints_unlocked := '{}'::jsonb;
  v_team.joined_at := v_now;
  v_team.finished_at := null;
  v_team.finish_duration_ms := null;
  v_team.last_clear_at := null;
  v_team.victory_flag := null;
  v_team.ai_offences := 0;
  v_team.disqualified := false;

  insert into public.teams (
    id, code, name, secret_code, members, current_room, cleared_rooms, hint_tokens,
    hints_unlocked, joined_at, finished_at, finish_duration_ms, last_clear_at,
    victory_flag, ai_offences, disqualified
  ) values (
    v_team.id, v_team.code, v_team.name, v_team.secret_code, v_team.members,
    v_team.current_room, v_team.cleared_rooms, v_team.hint_tokens, v_team.hints_unlocked,
    v_team.joined_at, null, null, null, null, 0, false
  );

  v_act_id := 'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5);
  insert into public.activities (id, timestamp, team_id, team_name, type, message)
  values (
    v_act_id,
    v_now,
    v_team.id,
    v_team.name,
    'join',
    format('Squad "%s" (%s) checked into the Digital Crime Lab.', v_team.name, v_team.code)
  );

  return jsonb_build_object(
    'team', public.team_to_json(v_team),
    'created', true,
    'snapshot', public.get_event_snapshot()
  );
end;
$$;

-- 8. Room Clear RPC
create or replace function public.clear_room(
  p_team_id text,
  p_room_id integer,
  p_victory_flag text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_team public.teams;
  v_cfg public.event_config;
  v_rem integer;
  v_clock_elapsed bigint;
  v_personal_elapsed bigint;
  v_duration bigint;
  v_flag text;
  v_title text;
  v_msg text;
  v_act_id text;
begin
  if p_room_id not between 1 and 5 then
    raise exception 'Invalid roomId.';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Squad not found.';
  end if;

  if v_team.cleared_rooms ? p_room_id::text then
    return jsonb_build_object(
      'team', public.team_to_json(v_team),
      'snapshot', public.get_event_snapshot()
    );
  end if;

  v_team.cleared_rooms := jsonb_set(
    v_team.cleared_rooms,
    array[p_room_id::text],
    to_jsonb(v_now)
  );
  v_team.last_clear_at := v_now;

  if p_room_id < 5 then
    v_team.current_room := greatest(v_team.current_room, p_room_id + 1);
  else
    select * into v_cfg from public.event_config where id = 1;
    v_rem := public.effective_remaining_seconds(v_cfg, v_now);
    v_clock_elapsed := greatest(1000::bigint, (v_cfg.duration_seconds - v_rem)::bigint * 1000);
    v_personal_elapsed := greatest(1000::bigint, v_now - v_team.joined_at);
    if v_cfg.running or v_cfg.remaining_seconds < v_cfg.duration_seconds then
      v_duration := v_clock_elapsed;
    else
      v_duration := v_personal_elapsed;
    end if;

    v_flag := coalesce(nullif(trim(coalesce(p_victory_flag, '')), ''), 'IEEE{DEBUG_CASE_404}');
    v_team.current_room := 5;
    v_team.finished_at := v_now;
    v_team.finish_duration_ms := v_duration;
    v_team.victory_flag := v_flag;
  end if;

  update public.teams
  set
    cleared_rooms = v_team.cleared_rooms,
    current_room = v_team.current_room,
    last_clear_at = v_team.last_clear_at,
    finished_at = v_team.finished_at,
    finish_duration_ms = v_team.finish_duration_ms,
    victory_flag = v_team.victory_flag
  where id = v_team.id;

  v_title := case p_room_id
    when 1 then 'Exhibit A: The Invisible Evidence'
    when 2 then 'Exhibit B: The Dead Wire'
    when 3 then 'Exhibit C: The Rigged Lock'
    when 4 then 'Exhibit D: The Tampered Trail'
    else 'Exhibit E: The Redacted Dossier'
  end;

  if p_room_id = 5 then
    v_msg := format(
      'CASE CLOSED! Squad "%s" cracked Exhibit E & unlocked DEBUG (%s tokens unused)!',
      v_team.name,
      v_team.hint_tokens
    );
  else
    v_msg := format('Squad "%s" solved %s.', v_team.name, v_title);
  end if;

  v_act_id := 'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5);
  insert into public.activities (id, timestamp, team_id, team_name, type, message, room_id)
  values (
    v_act_id,
    v_now,
    v_team.id,
    v_team.name,
    case when p_room_id = 5 then 'victory' else 'clear' end,
    v_msg,
    p_room_id
  );

  return jsonb_build_object(
    'team', public.team_to_json(v_team),
    'snapshot', public.get_event_snapshot()
  );
end;
$$;

-- 9. Hint Unlock RPC
create or replace function public.unlock_hint(
  p_team_id text,
  p_room_id integer,
  p_tier integer,
  p_mentor_pin text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_team public.teams;
  v_cfg public.event_config;
  v_secret public.event_secrets;
  v_key text := p_room_id::text || ':' || p_tier::text;
  v_act_id text;
begin
  if p_room_id not between 1 and 5 or p_tier not in (0, 1, 2) then
    raise exception 'Invalid roomId or hint tier.';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Squad not found.';
  end if;

  if v_team.hints_unlocked ? v_key then
    return jsonb_build_object(
      'team', public.team_to_json(v_team),
      'snapshot', public.get_event_snapshot()
    );
  end if;

  select * into v_cfg from public.event_config where id = 1;
  if p_tier > 0 and v_cfg.require_mentor_pin then
    select * into v_secret from public.event_secrets where id = 1;
    if upper(trim(coalesce(p_mentor_pin, ''))) <> upper(v_secret.mentor_pin) then
      raise exception 'Invalid Mentor PIN. Ask an IEEE Hint Mentor to unlock this tier.';
    end if;
  end if;

  if v_team.hint_tokens < p_tier then
    raise exception 'Not enough Hint Tokens (need %, remaining %).', p_tier, v_team.hint_tokens;
  end if;

  v_team.hint_tokens := v_team.hint_tokens - p_tier;
  v_team.hints_unlocked := jsonb_set(v_team.hints_unlocked, array[v_key], 'true'::jsonb);

  update public.teams
  set hint_tokens = v_team.hint_tokens, hints_unlocked = v_team.hints_unlocked
  where id = v_team.id;

  if p_tier > 0 then
    v_act_id := 'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5);
    insert into public.activities (id, timestamp, team_id, team_name, type, message, room_id)
    values (
      v_act_id,
      v_now,
      v_team.id,
      v_team.name,
      'hint',
      format(
        'Squad "%s" spent %s Hint Token%s on Exhibit 0%s.',
        v_team.name,
        p_tier,
        case when p_tier > 1 then 's' else '' end,
        p_room_id
      ),
      p_room_id
    );
  end if;

  return jsonb_build_object(
    'team', public.team_to_json(v_team),
    'snapshot', public.get_event_snapshot()
  );
end;
$$;

-- 10. Admin RPCs
create or replace function public.admin_verify_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret public.event_secrets;
begin
  v_secret := public.assert_admin_pin(p_pin);
  return jsonb_build_object(
    'ok', true,
    'mentorPin', v_secret.mentor_pin,
    'snapshot', public.get_event_snapshot()
  );
end;
$$;

create or replace function public.admin_control_timer(
  p_pin text,
  p_action text,
  p_duration_seconds integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_cfg public.event_config;
  v_rem integer;
  v_target integer;
begin
  perform public.assert_admin_pin(p_pin);
  select * into v_cfg from public.event_config where id = 1 for update;

  if p_action = 'start' then
    if not v_cfg.running then
      update public.event_config
      set
        started_at = v_now,
        running = true,
        phase = case when phase in ('briefing', 'paused') then 'active' else phase end,
        updated_at = now()
      where id = 1;
    end if;
  elsif p_action = 'pause' then
    if v_cfg.running then
      v_rem := public.effective_remaining_seconds(v_cfg, v_now);
      update public.event_config
      set
        remaining_seconds = v_rem,
        started_at = null,
        running = false,
        phase = case when phase = 'active' then 'paused' else phase end,
        updated_at = now()
      where id = 1;
    end if;
  elsif p_action = 'reset' then
    v_target := coalesce(p_duration_seconds, v_cfg.duration_seconds);
    update public.event_config
    set
      duration_seconds = v_target,
      remaining_seconds = v_target,
      started_at = null,
      running = false,
      updated_at = now()
    where id = 1;
  elsif p_action = 'set' and p_duration_seconds is not null and p_duration_seconds > 0 then
    update public.event_config
    set
      duration_seconds = p_duration_seconds,
      remaining_seconds = p_duration_seconds,
      started_at = case when running then v_now else null end,
      updated_at = now()
    where id = 1;
  else
    raise exception 'Invalid timer action.';
  end if;

  return jsonb_build_object('snapshot', public.get_event_snapshot());
end;
$$;

create or replace function public.admin_set_phase(p_pin text, p_phase text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_cfg public.event_config;
  v_rem integer;
begin
  perform public.assert_admin_pin(p_pin);
  if p_phase not in ('briefing', 'active', 'paused', 'debrief') then
    raise exception 'Invalid phase.';
  end if;

  select * into v_cfg from public.event_config where id = 1 for update;

  if p_phase = 'active' and not v_cfg.running then
    update public.event_config
    set phase = p_phase, started_at = v_now, running = true, updated_at = now()
    where id = 1;
  elsif p_phase in ('paused', 'debrief') and v_cfg.running then
    v_rem := public.effective_remaining_seconds(v_cfg, v_now);
    update public.event_config
    set phase = p_phase, remaining_seconds = v_rem, started_at = null, running = false, updated_at = now()
    where id = 1;
  else
    update public.event_config set phase = p_phase, updated_at = now() where id = 1;
  end if;

  return jsonb_build_object('snapshot', public.get_event_snapshot());
end;
$$;

create or replace function public.admin_update_settings(
  p_pin text,
  p_require_mentor_pin boolean default null,
  p_mentor_pin text default null,
  p_ai_proctor_mode text default null,
  p_strict_lockdown boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret public.event_secrets;
begin
  v_secret := public.assert_admin_pin(p_pin);

  if p_require_mentor_pin is not null then
    update public.event_config
    set require_mentor_pin = p_require_mentor_pin, updated_at = now()
    where id = 1;
  end if;

  if p_ai_proctor_mode is not null and p_ai_proctor_mode in ('off', 'smart', 'continuous') then
    update public.event_config
    set ai_proctor_mode = p_ai_proctor_mode, updated_at = now()
    where id = 1;
  end if;

  if p_strict_lockdown is not null then
    update public.event_config
    set strict_lockdown = p_strict_lockdown, updated_at = now()
    where id = 1;
  end if;

  if p_mentor_pin is not null and trim(p_mentor_pin) <> '' then
    update public.event_secrets
    set mentor_pin = upper(trim(p_mentor_pin))
    where id = 1
    returning * into v_secret;
  end if;

  return jsonb_build_object(
    'mentorPin', v_secret.mentor_pin,
    'snapshot', public.get_event_snapshot()
  );
end;
$$;

create or replace function public.log_proctor_event(
  p_team_id text,
  p_type text,
  p_severity text default 'medium',
  p_detail text default '',
  p_room_id integer default null,
  p_detected_tool text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_team public.teams;
  v_id text;
  v_sev text;
begin
  select * into v_team from public.teams where id = p_team_id;
  if not found then
    raise exception 'Squad not found.';
  end if;

  v_sev := case when p_severity in ('low', 'medium', 'high') then p_severity else 'medium' end;
  v_id := 'proc_' || v_now::text || '_' || substr(md5(random()::text), 1, 5);

  insert into public.proctor_events (
    id, timestamp, team_id, team_name, type, severity, detail, room_id, detected_tool
  ) values (
    v_id, v_now, v_team.id, v_team.name, p_type, v_sev, coalesce(p_detail, ''), p_room_id, p_detected_tool
  );

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.admin_broadcast(
  p_pin text,
  p_message text,
  p_severity text default 'info'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_msg text := trim(coalesce(p_message, ''));
  v_sev text := coalesce(nullif(trim(coalesce(p_severity, '')), ''), 'info');
  v_alert jsonb;
begin
  perform public.assert_admin_pin(p_pin);
  if v_msg = '' then
    raise exception 'Broadcast message cannot be empty.';
  end if;

  v_alert := jsonb_build_object(
    'id', 'bc_' || v_now::text,
    'message', v_msg,
    'severity', v_sev,
    'createdAt', v_now
  );

  update public.event_config
  set latest_broadcast = v_alert, updated_at = now()
  where id = 1;

  insert into public.activities (id, timestamp, team_id, team_name, type, message)
  values (
    'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5),
    v_now,
    'HQ',
    'HQ Dispatch',
    'admin',
    '[HQ DISPATCH] ' || v_msg
  );

  return jsonb_build_object('alert', v_alert, 'snapshot', public.get_event_snapshot());
end;
$$;

create or replace function public.admin_override_team(
  p_pin text,
  p_team_id text,
  p_adjust_tokens integer default null,
  p_force_clear_room integer default null,
  p_record_ai_offence boolean default false,
  p_remove boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_team public.teams;
  v_next_offence integer;
begin
  perform public.assert_admin_pin(p_pin);
  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Squad not found.';
  end if;

  if coalesce(p_remove, false) then
    delete from public.teams where id = p_team_id;
    insert into public.activities (id, timestamp, team_id, team_name, type, message)
    values (
      'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5),
      v_now,
      v_team.id,
      v_team.name,
      'admin',
      format('HQ removed squad "%s" from roster.', v_team.name)
    );
    return jsonb_build_object('snapshot', public.get_event_snapshot());
  end if;

  if p_adjust_tokens is not null then
    update public.teams
    set hint_tokens = greatest(-10, least(5, hint_tokens + p_adjust_tokens))
    where id = p_team_id;
  end if;

  if coalesce(p_record_ai_offence, false) then
    v_next_offence := coalesce(v_team.ai_offences, 0) + 1;
    if v_next_offence = 1 then
      update public.teams
      set ai_offences = 1, hint_tokens = greatest(-10, hint_tokens - 1)
      where id = p_team_id;
      insert into public.activities (id, timestamp, team_id, team_name, type, message)
      values (
        'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5),
        v_now, v_team.id, v_team.name, 'admin',
        format('NO-AI VIOLATION #1: Squad "%s" lost 1 clue token.', v_team.name)
      );
    elsif v_next_offence = 2 then
      update public.teams
      set ai_offences = 2, hint_tokens = greatest(-10, hint_tokens - 2)
      where id = p_team_id;
      insert into public.activities (id, timestamp, team_id, team_name, type, message)
      values (
        'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5),
        v_now, v_team.id, v_team.name, 'admin',
        format('NO-AI VIOLATION #2: Squad "%s" lost 2 clue tokens.', v_team.name)
      );
    else
      update public.teams
      set ai_offences = v_next_offence, disqualified = true
      where id = p_team_id;
      insert into public.activities (id, timestamp, team_id, team_name, type, message)
      values (
        'act_' || v_now::text || '_' || substr(md5(random()::text), 1, 5),
        v_now, v_team.id, v_team.name, 'admin',
        format('DISQUALIFIED (3rd No-AI Offence): Squad "%s".', v_team.name)
      );
    end if;
  end if;

  if p_force_clear_room is not null then
    perform public.clear_room(p_team_id, p_force_clear_room, null);
  end if;

  return jsonb_build_object('snapshot', public.get_event_snapshot());
end;
$$;

create or replace function public.admin_seed_demo(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now bigint := public.now_ms();
  v_cfg public.event_config;
begin
  perform public.assert_admin_pin(p_pin);
  select * into v_cfg from public.event_config where id = 1;

  update public.event_config
  set
    phase = 'active',
    duration_seconds = 3600,
    remaining_seconds = case when v_cfg.running then v_cfg.remaining_seconds else (34 * 60 + 18) end,
    started_at = case when v_cfg.running then v_cfg.started_at else v_now end,
    running = true,
    updated_at = now()
  where id = 1;

  insert into public.teams (
    id, code, name, members, current_room, cleared_rooms, hint_tokens,
    hints_unlocked, joined_at, finished_at, finish_duration_ms, last_clear_at, victory_flag
  ) values
    (
      'demo_1', 'DET-404A', 'Syntax Sleuths', array['Aarav K', 'Meera S', 'Rohan D'], 5,
      jsonb_build_object('1', v_now-1380000, '2', v_now-1140000, '3', v_now-840000, '4', v_now-480000, '5', v_now-180000),
      3, '{"2:0": true}'::jsonb, v_now-1560000, v_now-180000, 1362000, v_now-180000, 'IEEE{R0GU3_1NT3RN_C4UGHT}'
    ),
    (
      'demo_2', 'DET-771B', 'Null Pointers', array['Diya R', 'Karthik V'], 5,
      jsonb_build_object('1', v_now-1320000, '2', v_now-1020000, '3', v_now-720000, '4', v_now-360000, '5', v_now-60000),
      2, '{"3:1": true}'::jsonb, v_now-1560000, v_now-60000, 1455000, v_now-60000, 'IEEE{R0GU3_1NT3RN_C4UGHT}'
    ),
    (
      'demo_3', 'DET-902C', 'Binary Bandits', array['Sneha P', 'Vikram N', 'Ananya M'], 5,
      jsonb_build_object('1', v_now-1200000, '2', v_now-900000, '3', v_now-600000, '4', v_now-240000),
      2, '{"4:1": true}'::jsonb, v_now-1500000, null, null, v_now-240000, null
    ),
    (
      'demo_4', 'DET-318D', 'Stack Tracers', array['Rahul J', 'Nisha T'], 4,
      jsonb_build_object('1', v_now-1080000, '2', v_now-780000, '3', v_now-420000),
      1, '{"3:2": true}'::jsonb, v_now-1500000, null, null, v_now-420000, null
    ),
    (
      'demo_5', 'DET-559E', 'Byte Forensics', array['Pooja G', 'Siddharth L', 'Tanvi B'], 3,
      jsonb_build_object('1', v_now-960000, '2', v_now-540000),
      3, '{}'::jsonb, v_now-1440000, null, null, v_now-540000, null
    ),
    (
      'demo_6', 'DET-640F', 'Cold Case Coders', array['Arjun M', 'Kavya R'], 2,
      jsonb_build_object('1', v_now-660000),
      2, '{"1:1": true}'::jsonb, v_now-1320000, null, null, v_now-660000, null
    )
  on conflict (id) do update set
    cleared_rooms = excluded.cleared_rooms,
    finished_at = excluded.finished_at,
    finish_duration_ms = excluded.finish_duration_ms,
    last_clear_at = excluded.last_clear_at;

  insert into public.activities (id, timestamp, team_id, team_name, type, message, room_id) values
    ('act_demo_1', v_now - 60000, 'demo_2', 'Null Pointers', 'victory', 'CASE CLOSED! Squad "Null Pointers" cracked Exhibit 05 & deployed the fix (2 tokens unused)!', 5),
    ('act_demo_2', v_now - 180000, 'demo_1', 'Syntax Sleuths', 'victory', 'CASE CLOSED! Squad "Syntax Sleuths" cracked Exhibit 05 & deployed the fix (3 tokens unused)!', 5),
    ('act_demo_3', v_now - 240000, 'demo_3', 'Binary Bandits', 'clear', 'Squad "Binary Bandits" cracked Exhibit 04: The Tampered Trail.', 4),
    ('act_demo_4', v_now - 420000, 'demo_4', 'Stack Tracers', 'clear', 'Squad "Stack Tracers" cracked Exhibit 03: The Rigged Lock.', 3)
  on conflict (id) do nothing;

  return jsonb_build_object('snapshot', public.get_event_snapshot());
end;
$$;

create or replace function public.admin_reset_event(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_pin(p_pin);
  delete from public.teams where id is not null;
  delete from public.activities where id is not null;
  delete from public.proctor_events where id is not null;
  update public.event_config
  set
    phase = 'briefing',
    duration_seconds = 3600,
    remaining_seconds = 3600,
    started_at = null,
    running = false,
    latest_broadcast = null,
    updated_at = now()
  where id = 1;

  return jsonb_build_object('snapshot', public.get_event_snapshot());
end;
$$;

-- 11. Lock Down Internal Helpers & Grant Public RPC Execute
revoke execute on function public.now_ms() from public, anon, authenticated;
revoke execute on function public.effective_remaining_seconds(public.event_config, bigint) from public, anon, authenticated;
revoke execute on function public.team_to_json(public.teams) from public, anon, authenticated;
revoke execute on function public.assert_admin_pin(text) from public, anon, authenticated;

grant execute on function public.get_event_snapshot() to anon, authenticated;
grant execute on function public.register_team(text, text[], text, text) to anon, authenticated;
grant execute on function public.clear_room(text, integer, text) to anon, authenticated;
grant execute on function public.unlock_hint(text, integer, integer, text) to anon, authenticated;
grant execute on function public.admin_verify_pin(text) to anon, authenticated;
grant execute on function public.admin_control_timer(text, text, integer) to anon, authenticated;
grant execute on function public.admin_set_phase(text, text) to anon, authenticated;
grant execute on function public.admin_update_settings(text, boolean, text, text, boolean) to anon, authenticated;
grant execute on function public.log_proctor_event(text, text, text, text, integer, text) to anon, authenticated;
grant execute on function public.admin_broadcast(text, text, text) to anon, authenticated;
grant execute on function public.admin_override_team(text, text, integer, integer, boolean, boolean) to anon, authenticated;
grant execute on function public.admin_seed_demo(text) to anon, authenticated;
grant execute on function public.admin_reset_event(text) to anon, authenticated;

-- 12. Post-Event CSV Export View (for IEEE Certificates & Winners)
create or replace view public.leaderboard_export as
select
  row_number() over (
    order by
      disqualified asc,
      (finished_at is not null) desc,
      coalesce(finish_duration_ms, 9223372036854775807) asc,
      (select count(*) from jsonb_object_keys(cleared_rooms)) desc,
      hint_tokens desc,
      coalesce(last_clear_at, joined_at) asc
  ) as rank,
  code as squad_code,
  name as squad_name,
  array_to_string(members, ', ') as members,
  (select count(*) from jsonb_object_keys(cleared_rooms)) as exhibits_cleared,
  hint_tokens as unused_hint_tokens,
  ai_offences,
  round(finish_duration_ms / 1000.0, 1) as finish_time_seconds,
  case
    when disqualified then 'DISQUALIFIED'
    when finished_at is not null then 'CASE CLOSED'
    else 'IN PROGRESS'
  end as status,
  victory_flag
from public.teams;
