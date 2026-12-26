-- Apply once in the Supabase SQL editor. Re-running preserves existing rows.
begin;
create table if not exists public.yuktam_runs (
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid not null, title text not null, created_at timestamptz not null,
 body jsonb not null check (jsonb_typeof(body)='object'),
 primary key(owner,id)
);
create index if not exists yuktam_history on public.yuktam_runs(owner, created_at desc);
alter table public.yuktam_runs enable row level security;
revoke all on public.yuktam_runs from public, anon, authenticated;
grant select on public.yuktam_runs to authenticated;
grant select, insert, update, delete on public.yuktam_runs to service_role;
drop policy if exists yuktam_read_own on public.yuktam_runs;
create policy yuktam_read_own on public.yuktam_runs for select to authenticated using ((select auth.uid())=owner);
commit;
