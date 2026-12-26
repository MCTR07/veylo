-- Isolated staging only. Requires session_controls.sql and spaces.sql.
-- No titles, OAuth tokens, addresses or provider account IDs are retained.
-- Outcomes are client reports for duplicate suppression, never permission grants.
-- Policy controls future reservations. It cannot revoke provider grants or undo a prior request.
create table veylo_internal.calendar_rules(
 service text primary key check(service in ('Google Calendar','Outlook Calendar')),
 enabled boolean not null default false,
 revision int not null default 1 check(revision>0)
);
alter table veylo_internal.calendar_rules enable row level security;
revoke all on veylo_internal.calendar_rules from public,anon,authenticated;
insert into veylo_internal.calendar_rules(service) values('Google Calendar'),('Outlook Calendar');

create function public.veylo_calendar_rules() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 return (select jsonb_agg(to_jsonb(r) order by service) from veylo_internal.calendar_rules r);
end;
$$;

create function public.veylo_manage_calendar(provider text, allow_create boolean, expected integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform veylo_internal.require_owner();
 update veylo_internal.calendar_rules set enabled=allow_create,revision=revision+1
   where service=provider and revision=expected and allow_create is not null;
 if not found then raise exception 'Refresh settings before editing' using errcode='22023'; end if;
 insert into veylo_internal.owner_audit(actor,action,target,detail)
   values(auth.uid(),'calendar_access',provider,jsonb_build_object('enabled',allow_create,'revision',expected+1));
end;
$$;
revoke all on function public.veylo_calendar_rules(),public.veylo_manage_calendar(text,boolean,integer) from public,anon,authenticated;
grant execute on function public.veylo_calendar_rules(),public.veylo_manage_calendar(text,boolean,integer) to authenticated;

create table veylo_internal.calendar_receipts(
  request_id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  space uuid references public.veylo_spaces(id) on delete cascade,
  service text not null check(service in ('Google Calendar','Outlook Calendar')),
  task bigint not null check(task between 1 and 9007199254740991),
  state text not null default 'pending' check(state in ('pending','created','unknown','rejected')),
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table veylo_internal.calendar_receipts enable row level security;
revoke all on veylo_internal.calendar_receipts from public,anon,authenticated;
create index calendar_by_owner on veylo_internal.calendar_receipts(owner,requested_at desc);
create index calendar_by_space on veylo_internal.calendar_receipts(space);
-- A null space means the primary board. Unknown and interrupted attempts
-- must stay locked until reconciled, including across reloads and restores.
create unique index calendar_once on veylo_internal.calendar_receipts(owner,space,service,task)
  nulls not distinct where state <> 'rejected';

create function public.veylo_calendar_status(board_id uuid, provider text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform veylo_internal.require_account();
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.updated_at desc) from (
    select distinct on (task) task,state,updated_at,
      case when state <> 'rejected' then request_id end as marker
    from veylo_internal.calendar_receipts
    where owner=auth.uid() and service=provider and space is not distinct from board_id
    order by task, (state <> 'rejected') desc, updated_at desc
  ) r),'[]'::jsonb);
end;
$$;

create function public.veylo_calendar_begin(board_id uuid,provider text,task_id bigint,
  task_name text,task_day text,task_time text,duration integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  snapshot jsonb;
  result uuid;
begin
  perform veylo_internal.require_account();
  if not veylo_internal.workspace_access(true) then raise exception 'Access denied' using errcode='42501'; end if;
  if provider is null or provider not in ('Google Calendar','Outlook Calendar') or
     coalesce(task_id,0) not between 1 and 9007199254740991 or
     coalesce(duration,0) not between 1 and 1440 or
     length(btrim(coalesce(task_name,''))) not between 1 and 240 or task_name ~ '[[:cntrl:]]' or
     coalesce(task_day,'') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or
     coalesce(task_time,'') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    then raise exception 'Invalid request' using errcode='22023'; end if;
  perform 1 from veylo_internal.calendar_rules where service=provider and enabled for share;
  if not found then raise exception 'Creation disabled' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,17));
  if (select count(*) from veylo_internal.calendar_receipts where owner=auth.uid() and requested_at>now()-interval '1 hour') >= 60
    then raise exception 'Calendar limit reached'; end if;
  if board_id is null then
    select board into snapshot from public.veylo_workspaces where owner=auth.uid() for share;
  else
    select board into snapshot from public.veylo_spaces where owner=auth.uid() and id=board_id for share;
  end if;
  if not exists(
    select from jsonb_array_elements(snapshot->'items') x
    where x @> jsonb_build_object('type','Task','id',task_id,'title',task_name,'date',task_day,'time',task_time)
     and coalesce(nullif(x->>'minutes',''),'30')=duration::text
     and coalesce(x->>'archived','false')='false' and coalesce(x->>'meeting','false')='false'
     and coalesce(x->>'example','false')='false' and coalesce(x->>'status','0') in ('0','1','2')
     and coalesce(x->>'sourceKey','')='' and coalesce(x->>'series','')='' and coalesce(x->>'repeat','')=''
  ) then raise exception 'Task unavailable' using errcode='42501'; end if;
  insert into veylo_internal.calendar_receipts(owner,space,service,task)
    values(auth.uid(),board_id,provider,task_id) on conflict do nothing returning request_id into result;
  if result is null then raise exception 'Check calendar before another attempt'; end if;
  return result;
end;
$$;

create function public.veylo_calendar_finish(receipt uuid,outcome text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform veylo_internal.require_account();
  if not veylo_internal.workspace_access(true) or outcome is null or outcome not in ('created','unknown','rejected')
    then raise exception 'Invalid request' using errcode='22023'; end if;
  update veylo_internal.calendar_receipts set state=outcome, updated_at=now()
    where request_id=receipt and owner=auth.uid() and state='pending';
  if not found then raise exception 'Receipt unavailable' using errcode='42501'; end if;
end;
$$;
revoke all on function public.veylo_calendar_status(uuid,text),
  public.veylo_calendar_begin(uuid,text,bigint,text,text,text,integer),public.veylo_calendar_finish(uuid,text) from public,anon,authenticated;
grant execute on function public.veylo_calendar_status(uuid,text),
  public.veylo_calendar_begin(uuid,text,bigint,text,text,text,integer),public.veylo_calendar_finish(uuid,text) to authenticated;
