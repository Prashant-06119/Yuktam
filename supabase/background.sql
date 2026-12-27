-- Scheduler for opted-in, bounded startup runs. Apply after serverless.sql.
-- This migration prepares only the selector; schedule.sql is a separate operator step.
begin;
create index if not exists yuktam_running_queue on public.yuktam_runs(created_at)
 where body->>'status'='running' and body->>'background'='true';
create or replace function public.yuktam_next_work()
returns table(owner uuid,id uuid,body jsonb) language sql security invoker set search_path='' as $$
 select r.owner,r.id,r.body from public.yuktam_runs r
 where r.body->>'status'='running' and r.body->>'background'='true'
 and r.created_at>now()-interval '24 hours'
 and case when (r.body->>'busyUntil') ~ '^[0-9]{1,15}$'
          then (r.body->>'busyUntil')::bigint <= extract(epoch from now())*1000
          else not (r.body ? 'busyUntil') end
 order by r.created_at,r.id
 limit 1;
$$;
revoke all on function public.yuktam_next_work() from public,anon,authenticated;
grant execute on function public.yuktam_next_work() to service_role;
commit;
