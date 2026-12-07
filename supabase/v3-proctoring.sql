-- ============================================================================
-- CASE #404 V3 Proctoring Upgrade (CCTV Telemetry + AI Proctor Mode)
-- Paste into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Add AI Proctor Mode and Strict Lockdown settings to event_config
alter table public.event_config
  add column if not exists ai_proctor_mode text not null default 'off';

alter table public.event_config
  add column if not exists strict_lockdown boolean not null default true;

do $$
begin
  alter table public.event_config
    add constraint chk_event_ai_proctor_mode
    check (ai_proctor_mode in ('off', 'smart', 'continuous'));
exception when duplicate_object then null;
end $$;

-- 2. Create proctor_events table + indexes + RLS + Realtime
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

create index if not exists idx_proctor_events_timestamp on public.proctor_events (timestamp desc);
create index if not exists idx_proctor_events_team on public.proctor_events (team_id, timestamp desc);

alter table public.proctor_events enable row level security;

drop policy if exists "Public read proctor_events" on public.proctor_events;
create policy "Public read proctor_events"
  on public.proctor_events for select
  to anon, authenticated
  using (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'proctor_events'
  ) then
    alter publication supabase_realtime add table public.proctor_events;
  end if;
end $$;

-- 3. Drop old admin_update_settings overloads
drop function if exists public.admin_update_settings(text, boolean, text);
drop function if exists public.admin_update_settings(text, boolean, text, text);

-- 4. Update get_event_snapshot to include proctorEvents & aiProctorMode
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

-- 5. Update admin_update_settings & admin_reset_event + add log_proctor_event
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

grant execute on function public.admin_update_settings(text, boolean, text, text, boolean) to anon, authenticated;
grant execute on function public.log_proctor_event(text, text, text, text, integer, text) to anon, authenticated;
