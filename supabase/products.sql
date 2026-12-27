-- Yuktam published pilot hosting. Apply after schema.sql and serverless.sql.
-- No access through public Data API roles. The application enforces ownership
-- and validates each field against the published schema before using service_role.
begin;
create table if not exists public.yuktam_products (
 id uuid primary key, owner uuid not null, run_id uuid not null,
 spec jsonb not null check(jsonb_typeof(spec)='object'),
 active boolean not null default true, created_at timestamptz not null default now(),
 unique(owner,run_id),
 foreign key(owner,run_id) references public.yuktam_runs(owner,id) on delete restrict
);
alter table public.yuktam_products enable row level security;
revoke all on public.yuktam_products from public,anon,authenticated;
grant select,insert,update on public.yuktam_products to service_role;
create table if not exists public.yuktam_product_data (
 app_id uuid not null references public.yuktam_products(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 rev uuid not null,
 records jsonb not null check(jsonb_typeof(records)='array' and octet_length(records::text)<=262144),
 updated_at timestamptz not null default now(),
 primary key(app_id,user_id)
);
alter table public.yuktam_product_data enable row level security;
revoke all on public.yuktam_product_data from public,anon,authenticated;
grant select,insert,update,delete on public.yuktam_product_data to service_role;
create index if not exists yuktam_product_data_user on public.yuktam_product_data(user_id);
-- Import a checked free/offline template into an account without calling a model.
create or replace function public.yuktam_import(p_owner uuid,p_run jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare run_id uuid := (p_run->>'id')::uuid;
begin
 perform pg_advisory_xact_lock(178132410);
 if exists(select 1 from public.yuktam_runs where owner=p_owner and id=run_id and body->>'mode'='Hosted template') then return true; end if;
 if (select count(*) from public.yuktam_runs where owner=p_owner and body->>'mode'='Hosted template')>=5 then return false; end if;
 insert into public.yuktam_runs(owner,id,title,created_at,body) values(p_owner,run_id,left(p_run->'brief'->>'idea',100),now(),p_run);
 return true;
end $$;
revoke all on function public.yuktam_import(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.yuktam_import(uuid,jsonb) to service_role;
-- Atomically reserve no more than 3 hosted products per founder, including paused ones.
create or replace function public.yuktam_publish(p_owner uuid,p_run uuid,p_id uuid,p_spec jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare found_id uuid;
begin
 perform pg_advisory_xact_lock(178132409);
 -- The caller only supplies a checked snapshot from a completed run.
 if not exists(select 1 from public.yuktam_runs where owner=p_owner and id=p_run and body->>'status'='complete' and body ? 'venture') then return null; end if;
 select id into found_id from public.yuktam_products where owner=p_owner and run_id=p_run;
 if found_id is not null then
   update public.yuktam_products set active=true where id=found_id;
   return found_id;
 end if;
 if (select count(*) from public.yuktam_products where owner=p_owner)>=3 then return null; end if;
 insert into public.yuktam_products(id,owner,run_id,spec) values(p_id,p_owner,p_run,p_spec);
 return p_id;
end $$;
revoke all on function public.yuktam_publish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.yuktam_publish(uuid,uuid,uuid,jsonb) to service_role;
-- Lock the publication row so a pause wins against subsequent customer writes.
-- Atomic revision CAS; clients can never replace another user's workspace.
create or replace function public.yuktam_product_write(p_app uuid,p_user uuid,p_old uuid,p_new uuid,p_records jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 perform 1 from public.yuktam_products where id=p_app and active for share;
 if not found then return false; end if;
 if p_old is null then
   insert into public.yuktam_product_data(app_id,user_id,rev,records)
   values(p_app,p_user,p_new,p_records) on conflict(app_id,user_id) do nothing;
 else
   update public.yuktam_product_data set rev=p_new,records=p_records,updated_at=now()
   where app_id=p_app and user_id=p_user and rev=p_old;
 end if;
 get diagnostics n=row_count;
 return n=1;
end $$;
revoke all on function public.yuktam_product_write(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.yuktam_product_write(uuid,uuid,uuid,uuid,jsonb) to service_role;
-- Founder analytics expose aggregate workspace activity only, never identities or records.
create or replace function public.yuktam_product_metrics(p_owner uuid,p_app uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('workspaces',count(*),'active7d',count(*) filter (where d.updated_at>now()-interval '7 days'))
 from public.yuktam_product_data d join public.yuktam_products p on p.id=d.app_id
 where p.owner=p_owner and p.id=p_app;
$$;
revoke all on function public.yuktam_product_metrics(uuid,uuid) from public,anon,authenticated;
grant execute on function public.yuktam_product_metrics(uuid,uuid) to service_role;
commit;
