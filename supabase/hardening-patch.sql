-- ============================================================================
-- Supabase Postgres Best-Practices Hardening Patch (Idempotent)
-- Paste into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Expression, Composite & Partial Indexes (query-missing-indexes / query-partial-indexes)
create index if not exists idx_teams_lower_name on public.teams (lower(name));
create index if not exists idx_teams_upper_code on public.teams (upper(code));
create index if not exists idx_teams_leaderboard on public.teams (
  finished_at,
  finish_duration_ms asc nulls last,
  hint_tokens desc,
  joined_at asc
);
create index if not exists idx_teams_finished_partial on public.teams (
  finish_duration_ms asc,
  hint_tokens desc
) where finished_at is not null;

-- 2. Integrity Check Constraints (schema-constraints)
do $$
begin
  alter table public.teams add constraint chk_teams_hint_tokens check (hint_tokens between 0 and 5);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.teams add constraint chk_teams_current_room check (current_room between 1 and 5);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.event_config add constraint chk_event_duration_positive check (duration_seconds > 0);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.event_config add constraint chk_event_remaining_nonneg check (remaining_seconds >= 0);
exception when duplicate_object then null;
end $$;

-- 3. Restrict Internal Helper Functions from PostgREST (security-privileges)
revoke execute on function public.now_ms() from public, anon, authenticated;
revoke execute on function public.effective_remaining_seconds(public.event_config, bigint) from public, anon, authenticated;
revoke execute on function public.team_to_json(public.teams) from public, anon, authenticated;
revoke execute on function public.assert_admin_pin(text) from public, anon, authenticated;
