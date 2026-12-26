-- Isolated proposal after session_controls.sql and the matching security.sql.
-- Only the submitted text is shared. No joins to planners, private tickets or files.
create table veylo_internal.requests (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('support','tickets')),
  body text not null check (length(btrim(body)) between 1 and 1500),
  status text not null default 'open' check (status in ('open','in progress','closed')),
  reply text check (length(btrim(reply)) between 1 and 1500),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index request_mine on veylo_internal.requests(author, created_at desc);
create index request_queue on veylo_internal.requests(kind, updated_at desc);
alter table veylo_internal.requests enable row level security;
revoke all on veylo_internal.requests from public,anon,authenticated;

create function veylo_internal.can_assist(scope text) returns boolean
language sql security definer stable set search_path='' as $$
  select veylo_internal.strong_session() and (veylo_internal.is_elevated_owner() or
    exists (select from veylo_internal.delegates d where d.user_id=auth.uid() and scope=any(d.capabilities)));
$$;
revoke all on function veylo_internal.can_assist(text) from public,anon,authenticated;

create function public.veylo_submit_request(category text, message text) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  perform veylo_internal.require_account();
  if not veylo_internal.workspace_access(true) then raise exception 'Read only' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,2));
  if (select count(*) from veylo_internal.requests where author=auth.uid() and status<>'closed')>=10 then
    raise exception 'Close or withdraw a request before creating another';
  end if;
  insert into veylo_internal.requests(author,kind,body) values(auth.uid(),category,btrim(message)) returning id into result;
  return result;
end;
$$;

create function public.veylo_requests(page_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare help boolean; issues boolean;
begin
  perform veylo_internal.require_account();
  if page_offset is null or page_offset<0 then raise exception 'Invalid offset'; end if;
  help:=veylo_internal.can_assist('support');
  issues:=veylo_internal.can_assist('tickets');
  return coalesce((select jsonb_agg(to_jsonb(a)) from (
    select id,kind,body,status,reply,revision,updated_at,author=auth.uid() as mine
    from veylo_internal.requests
    where author=auth.uid() or (kind='support' and help) or (kind='tickets' and issues)
    order by updated_at desc,id limit 25 offset page_offset
  ) a),'[]'::jsonb);
end;
$$;

create function public.veylo_withdraw_request(request_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform veylo_internal.require_account();
  if not veylo_internal.workspace_access(true) then raise exception 'Read only' using errcode='42501'; end if;
  delete from veylo_internal.requests where id=request_id and author=auth.uid();
  if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
end;
$$;

create function public.veylo_resolve_request(request_id uuid, new_status text, response text, expected integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from veylo_internal.control_settings for update;
  if not veylo_internal.workspace_access(true) or not exists(
    select from veylo_internal.requests r where r.id=request_id and r.author<>auth.uid() and veylo_internal.can_assist(r.kind)
  ) then raise exception 'Permission required' using errcode='42501'; end if;
  if new_status not in ('in progress','closed') or response is null or not length(btrim(response)) between 1 and 1500 then
    raise exception 'Invalid response' using errcode='22023';
  end if;
  update veylo_internal.requests set reply=btrim(response),status=new_status,updated_at=now(),revision=revision+1
    where id=request_id and revision=expected;
  if not found then raise exception 'Request changed or unavailable'; end if;
  insert into veylo_internal.owner_audit(actor,action,target,detail)
    values(auth.uid(),'request_update',request_id::text,jsonb_build_object('status',new_status));
end;
$$;

-- Access to a single verified account's status by exact email. No listing or role mutations.
create function public.veylo_review_account(address text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  perform 1 from veylo_internal.control_settings for update;
  if not veylo_internal.can_assist('users') or not veylo_internal.workspace_access(true) then
    raise exception 'Permission required' using errcode='42501';
  end if;
  if (select count(*) from veylo_internal.owner_audit where actor=auth.uid() and action='account_review'
      and occurred_at>now()-interval '1 hour')>=30 then raise exception 'Try later'; end if;
  select jsonb_build_object('confirmed',true,'suspended',s.user_id is not null) into result
    from auth.users u left join veylo_internal.suspended_accounts s on s.user_id=u.id
    where u.email_confirmed_at is not null and lower(u.email)=lower(btrim(address)) and u.id<>auth.uid()
    and not exists(select from veylo_internal.owner_account where user_id=u.id)
    and not exists(select from veylo_internal.delegates where user_id=u.id);
  insert into veylo_internal.owner_audit(actor,action,target) values(auth.uid(),'account_review','verified status');
  return result;
end;
$$;

create function public.veylo_set_suggestions(enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from veylo_internal.control_settings for update;
  if not veylo_internal.can_assist('features') or not veylo_internal.workspace_access(true) then
    raise exception 'Permission required' using errcode='42501';
  end if;
  update veylo_internal.control_settings set category_suggestions=enabled;
  insert into veylo_internal.owner_audit(actor,action,target,detail)
    values(auth.uid(),'delegate_flag','category_suggestions',jsonb_build_object('value',enabled));
end;
$$;
create function public.veylo_restricted_log() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not veylo_internal.can_assist('audit') then raise exception 'Permission required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(a)) from (
    select occurred_at as at,action from veylo_internal.owner_audit where actor=auth.uid()
      and action in ('request_update','delegate_flag','delegate_publish','account_review')
      order by occurred_at desc,id limit 50
  ) a),'[]'::jsonb);
end;
$$;
revoke all on function public.veylo_submit_request(text,text),public.veylo_requests(integer),public.veylo_withdraw_request(uuid),
 public.veylo_resolve_request(uuid,text,text,integer),public.veylo_review_account(text),public.veylo_set_suggestions(boolean),public.veylo_restricted_log() from public,anon,authenticated;
grant execute on function public.veylo_submit_request(text,text),public.veylo_requests(integer),public.veylo_withdraw_request(uuid),
 public.veylo_resolve_request(uuid,text,text,integer),public.veylo_review_account(text),public.veylo_set_suggestions(boolean),public.veylo_restricted_log() to authenticated;
