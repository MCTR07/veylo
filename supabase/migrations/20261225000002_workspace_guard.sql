-- No backfill. Validate writes from all PostgREST clients, including older builds.
create schema if not exists veylo_internal;
revoke all on schema veylo_internal from public,anon,authenticated;

create function veylo_internal.guard_workspace() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b jsonb := new.board;
  r jsonb;
  photo text := b #>> '{profile,photo}';
  picture bytea;
begin
  if new.owner is distinct from auth.uid() or not exists (
    select 1 from auth.users u join auth.sessions s on s.user_id=u.id
    where u.id=new.owner and u.email_confirmed_at is not null
      and s.id=(auth.jwt()->>'session_id')::uuid
  ) then
    raise exception 'Verified session required' using errcode='42501';
  end if;
  if tg_op='UPDATE' and new.revision <> old.revision+1 then
    raise exception 'Invalid workspace revision' using errcode='22023';
  end if;
  if octet_length(b::text)>2000000 or jsonb_typeof(b->'counter') is distinct from 'number'
     or jsonb_typeof(b->'items') is distinct from 'array'
     or jsonb_typeof(b->'groups') is distinct from 'array'
     or jsonb_typeof(b->'fields') is distinct from 'array'
     or jsonb_typeof(b->'titles') is distinct from 'object'
     or b ?| array['role','is_admin','plan'] then
    raise exception 'Invalid workspace' using errcode='22023';
  end if;
  if b ? 'profile' and (jsonb_typeof(b#>'{profile,name}') is distinct from 'string'
    or length(btrim(b#>>'{profile,name}')) not between 1 and 50
    or b#>>'{profile,theme}' not in ('system','light','dark')
    or jsonb_typeof(b#>'{profile,days}') is distinct from 'array'
    or (b->'profile') ?| array['role','is_admin','plan']) then
    raise exception 'Invalid profile' using errcode='22023';
  end if;
  if coalesce(photo,'')<>'' then
    if length(photo)>100000 or left(photo,23)<>'data:image/jpeg;base64,' then
      raise exception 'Invalid photo format' using errcode='22023';
    end if;
    picture:=decode(substr(photo,24),'base64');
    if octet_length(picture)<16 or substring(picture from 1 for 3)<>decode('ffd8ff','hex')
       or substring(picture from octet_length(picture)-1)<>decode('ffd9','hex') then
      raise exception 'Invalid JPEG' using errcode='22023';
    end if;
  end if;
  for r in select value from jsonb_array_elements(b->'groups') loop
    if jsonb_typeof(r->'id') is distinct from 'string' or jsonb_typeof(r->'name') is distinct from 'string'
       or length(r->>'name') not between 1 and 2000 then
      raise exception 'Invalid category' using errcode='22023';
    end if;
  end loop;
  for r in select value from jsonb_array_elements(b->'items') loop
    if jsonb_typeof(r->'title') is distinct from 'string' or length(btrim(r->>'title')) not between 1 and 2000
       or jsonb_typeof(r->'id') is distinct from 'number'
       or coalesce(r->>'status','') not in ('0','1','2','3')
       or coalesce(r->>'priority','') not in ('0','1','2','3')
       or (r ? 'steps' and jsonb_typeof(r->'steps') <> 'array')
       or (r ? 'notes' and jsonb_typeof(r->'notes') <> 'string') then
      raise exception 'Invalid task' using errcode='22023';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function veylo_internal.guard_workspace() from public,anon,authenticated;
create trigger guard_workspace before insert or update on public.veylo_workspaces
for each row execute function veylo_internal.guard_workspace();

-- A signed-out JWT can outlive the underlying session. Restrict reads too.
create function veylo_internal.has_verified_session() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join auth.sessions s on u.id=s.user_id
    where u.id=auth.uid() and u.email_confirmed_at is not null
    and s.id=(auth.jwt()->>'session_id')::uuid
  );
$$;
revoke all on function veylo_internal.has_verified_session() from public,anon;
grant execute on function veylo_internal.has_verified_session() to authenticated;
create policy active_reader on public.veylo_workspaces as restrictive for select to authenticated
using ((select veylo_internal.has_verified_session()));
