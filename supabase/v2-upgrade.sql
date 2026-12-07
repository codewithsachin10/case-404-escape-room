-- ============================================================================
-- CASE #404 V2 Upgrade Patch (Secret Code Login, No-AI Penalties & Exhibits A-E)
-- Paste into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Add Team Secret Code + No-AI Offence columns
alter table public.teams add column if not exists secret_code text not null default '';
alter table public.teams add column if not exists ai_offences integer not null default 0;
alter table public.teams add column if not exists disqualified boolean not null default false;

-- Allow negative clue tokens (-10..5) when AI penalties push tokens below zero
alter table public.teams drop constraint if exists chk_teams_hint_tokens;
alter table public.teams add constraint chk_teams_hint_tokens check (hint_tokens between -10 and 5);

-- 2. Drop old RPC signatures so PostgREST has zero ambiguous overloads
drop function if exists public.register_team(text, text[], text);
drop function if exists public.admin_override_team(text, text, integer, integer, boolean);

-- 3. Update team_to_json (includes aiOffences & disqualified; NEVER exposes secret_code)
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

-- 4. Update get_event_snapshot (disqualified teams ranked last)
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
    'latestBroadcast', v_cfg.latest_broadcast,
    'settings', jsonb_build_object(
      'requireMentorPin', v_cfg.require_mentor_pin,
      'mentorPin', ''
    ),
    'serverTime', v_now
  );
end;
$$;

-- 5. Update register_team with Team Secret Code verification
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

-- 6. Update clear_room (Exhibits A-E + DEBUG Victory Flag)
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

-- 7. Update admin_override_team (supports No-AI penalty escalation)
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

-- 8. Update permissions & export view
revoke execute on function public.team_to_json(public.teams) from public, anon, authenticated;
grant execute on function public.register_team(text, text[], text, text) to anon, authenticated;
grant execute on function public.admin_override_team(text, text, integer, integer, boolean, boolean) to anon, authenticated;

drop view if exists public.leaderboard_export;
create view public.leaderboard_export as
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
