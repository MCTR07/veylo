-- Staging only. Deploy after session_controls and spaces. No credentials in boards.
create table veylo_internal.task_grants (
  owner uuid not null references auth.users(id) on delete cascade,
  space uuid references public.veylo_spaces(id) on delete cascade,
  provider text not null check(provider in ('Google Tasks','Microsoft To Do','Planner')),
  version uuid primary key default gen_random_uuid(),
  sealed text not null check(length(sealed) between 40 and 24000),
  phase text not null check(phase in ('pending','active')),
  frequency integer not null default 0 check(frequency in (0,15,30,60)),
  checked_at timestamptz,
  expires_at timestamptz not null,
  unique nulls not distinct (owner,space,provider)
);
alter table veylo_internal.task_grants enable row level security;
revoke all on veylo_internal.task_grants from public,anon,authenticated,service_role;
create index task_grant_expiry on veylo_internal.task_grants(expires_at);

create function public.veylo_sync_context(board_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform veylo_internal.require_account();
  if not veylo_internal.workspace_access(true)
    or (board_id is null and not exists(select from public.veylo_workspaces where owner=auth.uid()))
    or (board_id is not null and not exists(select from public.veylo_spaces where owner=auth.uid() and id=board_id))
    then raise exception 'Account unavailable' using errcode='42501'; end if;
  return jsonb_build_object('uid',auth.uid(),'sid',auth.jwt()->>'session_id');
end;
$$;
revoke all on function public.veylo_sync_context(uuid) from public,anon,authenticated;
grant execute on function public.veylo_sync_context(uuid) to authenticated;

-- Server-only. Every modification is conditional on the last version, including
-- provider refresh rotation. A disconnected grant cannot be recreated by a late read.
create function public.veylo_task_grant(person uuid,board_id uuid,service text,
  operation text,expected uuid,envelope text,cadence integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  g veylo_internal.task_grants%rowtype;
begin
  if person is null or service is null or service not in ('Google Tasks','Microsoft To Do','Planner')
    or (board_id is null and not exists(select from public.veylo_workspaces where owner=person))
    or (board_id is not null and not exists(select from public.veylo_spaces where owner=person and id=board_id))
    then raise exception 'Invalid grant context' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(person::text,39));
  delete from veylo_internal.task_grants where owner=person and expires_at<=now();
  select * into g from veylo_internal.task_grants where owner=person and space is not distinct from board_id and provider=service for update;
  if operation='get' then
    if g.version is null then return null; end if;
  elsif operation='begin' then
    if g.phase='active' then raise exception 'Already linked'; end if;
    delete from veylo_internal.task_grants where version=g.version;
    insert into veylo_internal.task_grants(owner,space,provider,sealed,phase,expires_at)
      values(person,board_id,service,envelope,'pending',now()+interval '10 minutes') returning * into g;
  elsif g.version is null or expected is distinct from g.version then
    raise exception 'Grant changed';
  elsif operation='remove' then
    delete from veylo_internal.task_grants where version=g.version;
    return null;
  elsif operation='activate' and g.phase='pending' then
    update veylo_internal.task_grants set sealed=envelope,phase='active',version=gen_random_uuid(),
      expires_at=now()+interval '30 days' where version=g.version returning * into g;
  elsif g.phase<>'active' then
    raise exception 'Authorize first';
  elsif operation='schedule' then
    update veylo_internal.task_grants set frequency=cadence,version=gen_random_uuid()
      where version=g.version returning * into g;
  elsif operation in ('read','automatic') then
    if (operation='automatic' and g.frequency=0) or
      g.checked_at>now()-(case when operation='automatic' then make_interval(mins=>g.frequency) else interval '1 minute' end)
      then raise exception 'Refresh not due'; end if;
    update veylo_internal.task_grants set checked_at=now(),version=gen_random_uuid()
      where version=g.version returning * into g;
  elsif operation='rotate' then
    update veylo_internal.task_grants set sealed=envelope,version=gen_random_uuid()
      where version=g.version returning * into g;
  else raise exception 'Unknown grant action';
  end if;
  return to_jsonb(g)-'owner'-'space'-'provider';
end;
$$;
revoke all on function public.veylo_task_grant(uuid,uuid,text,text,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.veylo_task_grant(uuid,uuid,text,text,uuid,text,integer) to service_role;
