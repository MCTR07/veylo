-- V4.4: no backfill, no owner seeded, no changes to existing workspace records.
create table veylo_internal.owner_account (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict
);
create table veylo_internal.suspended_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table veylo_internal.control_settings (
  singleton boolean primary key default true check (singleton),
  maintenance boolean not null default false,
  teams boolean not null default true,
  category_suggestions boolean not null default true
);
insert into veylo_internal.control_settings default values;
create table veylo_internal.announcements (
  id uuid primary key default gen_random_uuid(),
  body text not null check (length(btrim(body)) between 1 and 1000),
  published_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
create table veylo_internal.owner_audit (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null,
  action text not null,
  target text not null,
  detail jsonb not null default '{}',
  occurred_at timestamptz not null default now()
);
create index owner_audit_recent on veylo_internal.owner_audit(occurred_at desc,id);
create index announcement_recent on veylo_internal.announcements(published_at desc,id) where withdrawn_at is null;
alter table veylo_internal.owner_account enable row level security;
alter table veylo_internal.suspended_accounts enable row level security;
alter table veylo_internal.control_settings enable row level security;
alter table veylo_internal.announcements enable row level security;
alter table veylo_internal.owner_audit enable row level security;
revoke all on all tables in schema veylo_internal from public, anon, authenticated;

-- Both the signed JWT AND the live session must be elevated, and a verified factor must exist.
create function veylo_internal.is_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select veylo_internal.has_verified_session() and exists (
    select 1 from veylo_internal.owner_account where user_id=auth.uid()
  ) and exists (
    select 1 from auth.sessions where id=(auth.jwt()->>'session_id')::uuid
    and user_id=auth.uid() and (not_after is null or not_after>now())
  );
$$;
create function veylo_internal.is_elevated_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select veylo_internal.is_owner()
    and coalesce(auth.jwt()->>'aal','')='aal2'
    and exists (select 1 from auth.sessions where id=(auth.jwt()->>'session_id')::uuid
      and user_id=auth.uid() and aal::text='aal2')
    and exists (select 1 from auth.mfa_factors where user_id=auth.uid()
      and status::text='verified' and factor_type::text='totp');
$$;
create function veylo_internal.require_owner() returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if not veylo_internal.is_elevated_owner() then
    raise exception 'Owner MFA required' using errcode='42501';
  end if;
end;
$$;
create function veylo_internal.workspace_access(writing boolean) returns boolean
language sql stable security definer set search_path='' as $$
  select not exists (select 1 from veylo_internal.suspended_accounts where user_id=auth.uid())
    and (not writing or not exists (select 1 from veylo_internal.control_settings where maintenance)
      or veylo_internal.is_elevated_owner());
$$;
revoke all on function veylo_internal.is_owner(), veylo_internal.is_elevated_owner(),
  veylo_internal.require_owner(), veylo_internal.workspace_access(boolean) from public,anon,authenticated;
grant execute on function veylo_internal.workspace_access(boolean) to authenticated;
-- Restrictive policies compose with existing owner policies. Owner sees only their own board.
create policy operational_read on public.veylo_workspaces as restrictive for select to authenticated
using ((select veylo_internal.workspace_access(false)));
create policy operational_insert on public.veylo_workspaces as restrictive for insert to authenticated
with check ((select veylo_internal.workspace_access(true)));
create policy operational_update on public.veylo_workspaces as restrictive for update to authenticated
using ((select veylo_internal.workspace_access(true)))
with check ((select veylo_internal.workspace_access(true)));

create function public.veylo_control_state() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not veylo_internal.has_verified_session() then
    raise exception 'Verified session required' using errcode='42501';
  end if;
  return jsonb_build_object(
    'owner',veylo_internal.is_owner(),
    'elevated',veylo_internal.is_elevated_owner(),
    'suspended',not veylo_internal.workspace_access(false),
    'maintenance',(select maintenance from veylo_internal.control_settings),
    'flags',(select jsonb_build_object('teams',teams,'category_suggestions',category_suggestions) from veylo_internal.control_settings),
    'announcements',coalesce((select jsonb_agg(to_jsonb(a)) from
      (select id,body,published_at from veylo_internal.announcements where withdrawn_at is null
       order by published_at desc,id limit 5) a),'[]'::jsonb)
  );
end;
$$;
create function public.veylo_owner_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform veylo_internal.require_owner();
  return jsonb_build_object(
    'accounts',(select count(*) from auth.users),
    'confirmed',(select count(*) from auth.users where email_confirmed_at is not null),
    'signed_in_7d',(select count(*) from auth.users where last_sign_in_at>=now()-interval '7 days'),
    'workspaces',(select count(*) from public.veylo_workspaces),
    'suspended',(select count(*) from veylo_internal.suspended_accounts),
    'audit',coalesce((select jsonb_agg(to_jsonb(a)) from
      (select id,action,target,detail,occurred_at from veylo_internal.owner_audit order by occurred_at desc,id limit 100) a),'[]'::jsonb),
    'announcements',coalesce((select jsonb_agg(to_jsonb(a)) from
      (select id,body,published_at,withdrawn_at from veylo_internal.announcements order by published_at desc,id limit 100) a),'[]'::jsonb)
  );
end;
$$;
create function public.veylo_owner_users(term text default '', page_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform veylo_internal.require_owner();
  if length(term)>254 or page_offset is null or page_offset<0 then
    raise exception 'Invalid search' using errcode='22023';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(a)) from (
    select u.id,u.email,u.created_at,u.last_sign_in_at,(u.email_confirmed_at is not null) confirmed,
      (o.user_id is not null) owner,(s.user_id is not null) suspended
    from auth.users u left join veylo_internal.owner_account o on o.user_id=u.id
    left join veylo_internal.suspended_accounts s on s.user_id=u.id
    where strpos(lower(coalesce(u.email,'')),lower(coalesce(term,'')))>0
      or coalesce(term,'')=''
      or u.id::text=term
    order by u.created_at desc,u.id limit 25 offset page_offset
  ) a),'[]'::jsonb);
end;
$$;
create function public.veylo_owner_action(operation text, target text, value jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  subject uuid;
  enabled boolean;
  announcement_id uuid;
begin
  perform veylo_internal.require_owner();
  -- Serialize control writes and their audit entries; no client can write tables directly.
  perform 1 from veylo_internal.control_settings for update;
  case operation
    when 'suspension' then
      subject:=target::uuid;
      if subject is null or subject=auth.uid() or not exists(select 1 from auth.users where id=subject)
        or jsonb_typeof(value) is distinct from 'boolean' then
        raise exception 'Invalid user control' using errcode='22023';
      end if;
      enabled:=value::text::boolean;
      if enabled then
        insert into veylo_internal.suspended_accounts(user_id) values(subject) on conflict do nothing;
      else
        delete from veylo_internal.suspended_accounts where user_id=subject;
      end if;
    when 'maintenance' then
      if target is distinct from 'workspace' or jsonb_typeof(value) is distinct from 'boolean' then
        raise exception 'Invalid maintenance setting' using errcode='22023';
      end if;
      update veylo_internal.control_settings set maintenance=value::text::boolean;
    when 'flag' then
      if jsonb_typeof(value) is distinct from 'boolean' then
        raise exception 'Invalid feature setting' using errcode='22023';
      end if;
      case target
        when 'teams' then update veylo_internal.control_settings set teams=value::text::boolean;
        when 'category_suggestions' then update veylo_internal.control_settings set category_suggestions=value::text::boolean;
        else raise exception 'Unknown feature' using errcode='22023';
      end case;
    when 'publish' then
      if target is distinct from 'announcement' or jsonb_typeof(value) is distinct from 'string' then
        raise exception 'Invalid announcement' using errcode='22023';
      end if;
      insert into veylo_internal.announcements(body) values (btrim(value#>>'{}')) returning id into announcement_id;
      target:=announcement_id::text;
      value:='null'::jsonb; -- audit does not duplicate announcement text
    when 'withdraw' then
      announcement_id:=target::uuid;
      if value is distinct from 'null'::jsonb and value is not null then
        raise exception 'Invalid withdrawal' using errcode='22023';
      end if;
      update veylo_internal.announcements set withdrawn_at=now() where id=announcement_id and withdrawn_at is null;
      if not found then raise exception 'Announcement unavailable' using errcode='22023'; end if;
    else raise exception 'Unknown owner action' using errcode='22023';
  end case;
  insert into veylo_internal.owner_audit(actor,action,target,detail)
  values(auth.uid(),operation,target,jsonb_build_object('value',value));
end;
$$;
revoke all on function public.veylo_control_state(),public.veylo_owner_overview(),
  public.veylo_owner_users(text,integer),public.veylo_owner_action(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.veylo_control_state(),public.veylo_owner_overview(),
  public.veylo_owner_users(text,integer),public.veylo_owner_action(text,text,jsonb) to authenticated;
