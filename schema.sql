create table public.tracker_state(
 owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null check(jsonb_typeof(payload->'weeks')='array' and payload ? 'weeks' and octet_length(payload::text)<5000000)
);
alter table public.tracker_state enable row level security;
revoke all on public.tracker_state from public,anon,authenticated;
grant select,insert(payload),update(payload,revision) on public.tracker_state to authenticated;
create policy personal on public.tracker_state for all to authenticated
using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
alter publication supabase_realtime add table public.tracker_state;
create function public.delete_tracker_account() returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from jsonb_array_elements(auth.jwt()->'amr') a where a->>'method'='otp' and (a->>'timestamp')::bigint > extract(epoch from now())-300) then raise exception 'fresh OTP required'; end if;
 delete from auth.users where id=auth.uid();
end;
$$;
revoke all on function public.delete_tracker_account() from public,anon;
grant execute on function public.delete_tracker_account() to authenticated;
