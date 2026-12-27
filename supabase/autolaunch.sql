-- Atomic, explicitly authorized launch after scope approval and compiler QA.
begin;
create or replace function public.yuktam_auto_publish(p_owner uuid,p_run uuid,p_old uuid,p_new uuid,p_id uuid,p_spec jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare body_value jsonb; published uuid;
begin
 perform pg_advisory_xact_lock(178132409);
 select body into body_value from public.yuktam_runs where owner=p_owner and id=p_run for update;
 if body_value is null or (body_value->>'rev') is distinct from p_old::text or (body_value->>'status') is distinct from 'running'
 or (body_value->>'publishPending') is distinct from 'true'
 or (body_value->>'autoPublish') is distinct from 'true'
 or (body_value->'plan'->>'approved') is distinct from 'true'
 or body_value->'venture' is null or jsonb_array_length(coalesce(body_value->'ventureChecks','[]'::jsonb))<4 then return null; end if;
 body_value:=body_value||jsonb_build_object('status','complete','publishPending',false,'rev',p_new);
 update public.yuktam_runs set body=body_value where owner=p_owner and id=p_run;
 published:=public.yuktam_publish(p_owner,p_run,p_id,p_spec);
 body_value:=body_value||jsonb_build_object('autoPublication',case when published is null then 'slot-limit' else 'live' end,'publicationId',published);
 update public.yuktam_runs set body=body_value where owner=p_owner and id=p_run;
 return body_value;
end $$;
revoke all on function public.yuktam_auto_publish(uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.yuktam_auto_publish(uuid,uuid,uuid,uuid,uuid,jsonb) to service_role;
commit;
