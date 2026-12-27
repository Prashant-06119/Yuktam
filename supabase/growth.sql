-- Opt-in feedback-driven growth: bounded drafts, no automatic outbound messages.
begin;
alter table public.yuktam_product_feedback add column if not exists ai_consent boolean not null default false;
alter table public.yuktam_products add column if not exists previous_copy jsonb;
alter table public.yuktam_products add column if not exists offer jsonb;
-- Separate RPC avoids ambiguity with old clients and preserves existing consent defaults.
create or replace function public.yuktam_share_feedback_v2(p_app uuid,p_user uuid,p_rating int,p_note text,p_ai boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.yuktam_products where id=p_app and active for share;
 if not found then return false; end if;
 insert into public.yuktam_product_feedback(app_id,user_id,rating,note,ai_consent) values(p_app,p_user,p_rating,p_note,p_ai)
 on conflict(app_id,user_id) do update set rating=excluded.rating,note=excluded.note,ai_consent=excluded.ai_consent,updated_at=now();
 return true;
end $$;
revoke all on function public.yuktam_share_feedback_v2(uuid,uuid,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.yuktam_share_feedback_v2(uuid,uuid,integer,text,boolean) to service_role;
-- Existing queue semantics plus at most two feedback-driven drafts within the
-- first 30 days, only from newly submitted, explicitly AI-consenting feedback.
create or replace function public.yuktam_next_work()
returns table(owner uuid,id uuid,body jsonb) language sql security invoker set search_path='' as $$
 select r.owner,r.id,r.body from public.yuktam_runs r
 where r.body->>'background'='true'
 and (
 (r.body->>'status'='running' and (r.created_at>now()-interval '24 hours' or (r.body->>'growthBuilding'='true' and r.created_at>now()-interval '30 days'))
 and case when (r.body->>'busyUntil') ~ '^[0-9]{1,15}$' then (r.body->>'busyUntil')::bigint <= extract(epoch from now())*1000 else not (r.body ? 'busyUntil') end)
 or
 (r.body->>'status'='complete' and r.body->>'growthAuto'='true' and r.created_at>now()-interval '30 days'
 and r.body->'plan'->>'approved'='true' and jsonb_array_length(coalesce(r.body->'usage','[]'::jsonb))<34
 and coalesce((r.body->>'growthCycles')::int,0)<2 and not (r.body ? 'growthDraft')
 and exists(select 1 from public.yuktam_products p where p.owner=r.owner and p.run_id=r.id and p.active
 and (select count(*) from public.yuktam_product_feedback f where f.app_id=p.id and f.ai_consent and extract(epoch from f.updated_at)*1000>coalesce((r.body->>'growthCursor')::bigint,0))>=3))
 )
 order by case when r.body->>'status'='running' then 0 else 1 end,r.created_at,r.id limit 1;
$$;
-- Only the owner-facing API can invoke this. Atomic copy-only publish or rollback.
create or replace function public.yuktam_growth_copy(p_owner uuid,p_run uuid,p_old uuid,p_new uuid,p_draft jsonb,p_undo boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b jsonb; p public.yuktam_products%rowtype; copy jsonb;
begin
 select body into b from public.yuktam_runs where owner=p_owner and id=p_run for update;
 if b is null or (b->>'rev') is distinct from p_old::text or (b->>'status') is distinct from 'complete' then return null; end if;
 select * into p from public.yuktam_products where owner=p_owner and run_id=p_run for update;
 if not found then return null; end if;
 if p_undo then copy:=p.previous_copy; else
   if b->'growthDraft' is null or p_draft is distinct from jsonb_build_object('headline',b->'growthDraft'->'headline','description',b->'growthDraft'->'description') then return null; end if;
   copy:=p_draft;
 end if;
 if copy is null or jsonb_typeof(copy->'headline')<>'string' or jsonb_typeof(copy->'description')<>'string' then return null; end if;
 update public.yuktam_products set spec=spec||copy,previous_copy=case when p_undo then null else jsonb_build_object('headline',p.spec->'headline','description',p.spec->'description') end where id=p.id;
 b:=jsonb_set(b,'{venture}',(b->'venture')||copy)||jsonb_build_object('rev',p_new);
 if not p_undo then b:=(b-'growthDraft')||jsonb_build_object('lastGrowthDraft',b->'growthDraft'); end if;
 update public.yuktam_runs set body=b where owner=p_owner and id=p_run;
 return b;
end $$;
revoke all on function public.yuktam_growth_copy(uuid,uuid,uuid,uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.yuktam_growth_copy(uuid,uuid,uuid,uuid,jsonb,boolean) to service_role;
commit;
