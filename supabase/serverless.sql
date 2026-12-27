-- Apply after schema.sql in the same Supabase project. Safe to repeat.
begin;
create table if not exists public.yuktam_daily (
  owner uuid references auth.users(id) on delete cascade,
  day date not null, used int not null check(used>=0), primary key(owner,day)
);
alter table public.yuktam_daily enable row level security;
revoke all on public.yuktam_daily from public, anon, authenticated;
grant select,insert,update,delete on public.yuktam_daily to service_role;

create table if not exists public.yuktam_test_plans (
 owner uuid primary key references auth.users(id) on delete cascade,
 rev uuid not null, sub text unique, state text not null, until_ts bigint not null, link text
);
alter table public.yuktam_test_plans enable row level security;
revoke all on public.yuktam_test_plans from public,anon,authenticated;
grant select,insert,update on public.yuktam_test_plans to service_role;

create or replace function public.yuktam_start(p_owner uuid,p_run jsonb,p_max integer,p_sandbox boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
 d date := (now() at time zone 'UTC')::date;
begin
 perform pg_advisory_xact_lock(178132408);
 if coalesce((select used from public.yuktam_daily where owner=p_owner and day=d) ,0)>=
    (case when p_sandbox and exists(select 1 from public.yuktam_test_plans where owner=p_owner and state='active' and until_ts>extract(epoch from now())) then 30 else 3 end)
    or (select coalesce(sum(used),0) from public.yuktam_daily where day=d)>=p_max
 then return false; end if;
 insert into public.yuktam_runs(owner,id,title,created_at,body) values
 (p_owner,(p_run->>'id')::uuid,left(p_run->'brief'->>'idea',100),now(),p_run);
 insert into public.yuktam_daily(owner,day,used) values(p_owner,d,1)
 on conflict(owner,day) do update set used=public.yuktam_daily.used+1;
 delete from public.yuktam_daily where day<d-30;
 return true;
end $$;
revoke all on function public.yuktam_start(uuid,jsonb,integer,boolean) from public,anon,authenticated;
grant execute on function public.yuktam_start(uuid,jsonb,integer,boolean) to service_role;
commit;
