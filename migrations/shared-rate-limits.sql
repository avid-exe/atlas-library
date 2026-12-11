-- Run before deploying the shared rate-limit code. Safe to run again.
-- Service-role only: no public access to counters or the reservation function.
create table if not exists public.rate_limits (
  key text primary key check (char_length(key) between 1 and 160),
  hits integer not null check (hits > 0),
  resets_at timestamptz not null
);
create index if not exists rate_limits_reset_idx on public.rate_limits (resets_at);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;

create or replace function public.consume_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_reset timestamptz;
  v_allowed boolean;
begin
  if p_key is null or char_length(p_key) not between 1 and 160
     or p_limit is null or p_limit not between 1 and 100000
     or p_window_seconds is null or p_window_seconds not between 1 and 86400 then
    raise exception 'Invalid rate-limit rule';
  end if;

  -- ON CONFLICT locks the counter and checks the latest row, not a separate read.
  -- Denials neither increment the counter nor prolong the lockout.
  insert into public.rate_limits as r (key, hits, resets_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    hits = case when r.resets_at <= v_now then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at <= v_now then excluded.resets_at else r.resets_at end
  where r.resets_at <= v_now or r.hits < p_limit
  returning resets_at into v_reset;
  v_allowed := found;
  if not v_allowed then
    select resets_at into v_reset from public.rate_limits where key = p_key;
  end if;

  -- Bounded opportunistic cleanup; no scheduler needed and no waits on active rows.
  delete from public.rate_limits where key in (
    select key from public.rate_limits
    where resets_at < v_now - interval '1 day'
    order by resets_at limit 100 for update skip locked
  );
  if v_allowed then return 0; end if;
  return greatest(1, ceil(extract(epoch from (v_reset - clock_timestamp())))::integer);
end;
$$;
revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
notify pgrst, 'reload schema';
