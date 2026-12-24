create function public.veylo_delete_self(confirmation text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if confirmation is distinct from 'DELETE' or actor is null or not exists (
    select 1 from auth.sessions
    where id = (auth.jwt()->>'session_id')::uuid and user_id = actor
    and created_at > now() - interval '5 minutes'
  ) then
    raise exception 'Confirm deletion after a fresh sign-in' using errcode='42501';
  end if;
  delete from auth.users where id = actor;
end;
$$;
revoke execute on function public.veylo_delete_self(text) from public, anon, authenticated;
grant execute on function public.veylo_delete_self(text) to authenticated;
