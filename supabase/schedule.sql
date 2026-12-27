-- Optional background execution. Set WORKER_SECRET in Vercel Production first,
-- and store the same 64-character hex value in Supabase Vault named yuktam_worker.
-- Never commit the secret. Then apply this file. Disable with
-- select cron.unschedule('yuktam-workforce-minute');
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists pgcrypto with schema extensions;
-- Restrict pg_net where possible. Managed grants may remain; the HTTP queue
-- must never contain a reusable credential.
revoke all on schema net from public,anon,authenticated;
revoke all on all functions in schema net from public,anon,authenticated;
revoke all on all tables in schema net from public,anon,authenticated;
revoke all on all sequences in schema net from public,anon,authenticated;
create schema if not exists yuktam_private;
revoke all on schema yuktam_private from public,anon,authenticated;
create or replace function yuktam_private.dispatch_tick()
returns void language plpgsql security invoker set search_path='' as $$
declare secret_value text; job record; expires bigint; payload text;
begin
 select id,body->>'rev' as rev into job from public.yuktam_next_work();
 if not found or job.rev is null or job.rev !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return; end if;
 select decrypted_secret into secret_value from vault.decrypted_secrets where name='yuktam_worker';
 if secret_value is null or secret_value !~ '^[a-f0-9]{64}$' then return; end if;
 expires:=floor(extract(epoch from clock_timestamp()))::bigint+120;
 payload:=job.id::text||':'||job.rev||':'||expires::text;
 perform net.http_post(
   url:='https://yuktam-zeta.vercel.app/api/worker',
   headers:=jsonb_build_object('Content-Type','application/json','X-Yuktam-Signature',encode(extensions.hmac(payload,secret_value,'sha256'),'hex')),
   body:=jsonb_build_object('id',job.id,'rev',job.rev,'expires',expires),
   timeout_milliseconds:=175000
 );
end $$;
revoke all on function yuktam_private.dispatch_tick() from public,anon,authenticated;
-- Named jobs are replaced rather than duplicated when the migration is repeated.
select cron.schedule('yuktam-workforce-minute','* * * * *','select yuktam_private.dispatch_tick();');
commit;
