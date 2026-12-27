-- Explicitly shared pilot feedback. Only the writer and the founder API can read it.
begin;
create table if not exists public.yuktam_product_feedback (
 app_id uuid not null references public.yuktam_products(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 rating int not null check(rating between 1 and 5),
 note text not null check(length(note)<=400),
 updated_at timestamptz not null default now(),
 primary key(app_id,user_id)
);
alter table public.yuktam_product_feedback enable row level security;
revoke all on public.yuktam_product_feedback from public,anon,authenticated;
grant select,insert,update,delete on public.yuktam_product_feedback to service_role;
create index if not exists yuktam_feedback_user on public.yuktam_product_feedback(user_id);
create or replace function public.yuktam_share_feedback(p_app uuid,p_user uuid,p_rating int,p_note text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.yuktam_products where id=p_app and active for share;
 if not found then return false; end if;
 insert into public.yuktam_product_feedback(app_id,user_id,rating,note) values(p_app,p_user,p_rating,p_note)
 on conflict(app_id,user_id) do update set rating=excluded.rating,note=excluded.note,updated_at=now();
 return true;
end $$;
revoke all on function public.yuktam_share_feedback(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.yuktam_share_feedback(uuid,uuid,integer,text) to service_role;
commit;
