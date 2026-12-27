-- Apply as a single transaction in isolated staging AFTER security.sql and ai_limits.sql.
-- No modification of managed Auth tables. Block access to Veylo, not the Auth provider.
create table veylo_internal.session_blocks (
  account uuid references auth.users(id) on delete cascade,
  sid uuid not null,
  disabled_at timestamptz not null default now(),
  primary key (account,sid)
);
create table veylo_internal.terms_receipts (
  account uuid references auth.users(id) on delete cascade,
  version text not null check(version='2026-12'),
  accepted_at timestamptz not null default now(),
  primary key (account,version)
);
alter table veylo_internal.session_blocks enable row level security;
alter table veylo_internal.terms_receipts enable row level security;
revoke all on veylo_internal.terms_receipts,veylo_internal.session_blocks from public,anon,authenticated;

create or replace function veylo_internal.has_verified_session() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
   select from auth.users u join auth.sessions s on s.user_id=u.id
   -- Third-party OAuth clients get no application data or admin privileges.
   where auth.jwt()->>'client_id' is null
     and u.id=auth.uid() and u.email_confirmed_at is not null
     and s.id=(auth.jwt()->>'session_id')::uuid and (s.not_after is null or s.not_after>now())
     and not exists(select from veylo_internal.session_blocks b where b.account=u.id and b.sid=s.id)
 );
$$;

create policy live_session on public.veylo_workspaces as restrictive for all to authenticated
 using ((select veylo_internal.has_verified_session()))
 with check ((select veylo_internal.has_verified_session()));

create function veylo_internal.require_account() returns void
language plpgsql stable security definer set search_path='' as $$
begin
 if not veylo_internal.has_verified_session() or not veylo_internal.workspace_access(false)
    or not veylo_internal.factor_access() then
   raise exception 'Access denied' using errcode='42501';
 end if;
end;
$$;
revoke all on function veylo_internal.require_account() from public,anon,authenticated;

create function public.veylo_terms(policy_version text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 insert into veylo_internal.terms_receipts(account,version) values(auth.uid(),policy_version) on conflict do nothing;
end;
$$;

-- A recognition belongs only to the observing sign-in. Another device cannot
-- dismiss an alert here, even when both sessions belong to the same account.
create table veylo_internal.session_reviews(
 account uuid not null references auth.users(id) on delete cascade,
 observer uuid not null,
 sid uuid not null,
 reviewed_at timestamptz not null default now(),
 check (observer<>sid),
 primary key(account,observer,sid)
);
alter table veylo_internal.session_reviews enable row level security;
revoke all on veylo_internal.session_reviews from public,anon,authenticated;

create function public.veylo_recognize_session(target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 delete from veylo_internal.session_reviews r where account=auth.uid() and
  (reviewed_at<now()-interval '90 days' or not exists(select from auth.sessions s where s.id=r.observer and s.user_id=auth.uid())
    or not exists(select from auth.sessions s where s.id=r.sid and s.user_id=auth.uid()));
 insert into veylo_internal.session_reviews(account,observer,sid)
 select user_id,(auth.jwt()->>'session_id')::uuid,id from auth.sessions s
 where user_id=auth.uid() and id=target and id<>(auth.jwt()->>'session_id')::uuid and (not_after is null or not_after>now())
 and not exists(select from veylo_internal.session_blocks b where b.account=auth.uid() and b.sid=s.id)
 on conflict(account,observer,sid) do update set reviewed_at=now();
 if not found then raise exception 'Unknown session' using errcode='22023'; end if;
end;
$$;
revoke all on function public.veylo_recognize_session(uuid) from public,anon,authenticated;
grant execute on function public.veylo_recognize_session(uuid) to authenticated;

-- Record only sign-ins that pass the Veylo session check, with server
-- timestamps. Keep history outside the planner and the editable user profile.
-- No credentials, IP address, user-agent string or device fingerprint.
create table veylo_internal.sign_ins (
  account uuid references auth.users(id) on delete cascade,
  sid uuid not null,
  started timestamptz not null,
  mfa boolean not null,
  primary key(account,sid)
);
alter table veylo_internal.sign_ins enable row level security;
revoke all on veylo_internal.sign_ins from public,anon,authenticated;

-- Run only from a reviewed database maintenance job. Bound each transaction.
create index sign_ins_age on veylo_internal.sign_ins(started);
create function veylo_internal.prune_sign_ins() returns integer
language sql volatile security invoker set search_path='' as $$
 with aged as (
   select account,sid from veylo_internal.sign_ins
   where started<now()-interval '30 days'
   order by started,account,sid limit 1000 for update skip locked
 ), removed as (
   delete from veylo_internal.sign_ins h using aged a
   where h.account=a.account and h.sid=a.sid returning 1
 )
 select count(*)::integer from removed;
$$;
revoke all on function veylo_internal.prune_sign_ins() from public,anon,authenticated,service_role;

create function public.veylo_sign_ins() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 return (select coalesce(jsonb_agg(jsonb_build_object(
   'started',h.started,'mfa',h.mfa,
   'state',case
     when b.sid is not null then 'blocked'
     when s.id is null then 'ended'
     when s.not_after<=now() then 'expired'
     when s.id=(auth.jwt()->>'session_id')::uuid then 'current'
     else 'active' end
   ) order by h.started desc,h.sid),'[]'::jsonb)
   from (select account,sid,started,mfa from veylo_internal.sign_ins
     where account=auth.uid() and started>=now()-interval '30 days'
     order by started desc,sid limit 20) h
   left join auth.sessions s on s.user_id=h.account and s.id=h.sid
   left join veylo_internal.session_blocks b on b.account=h.account and b.sid=h.sid);
end;
$$;
revoke all on function public.veylo_sign_ins() from public,anon,authenticated;
grant execute on function public.veylo_sign_ins() to authenticated;

-- Called with POST. Repeated checks do not append events or change the
-- sign-in time. An upgrade to verified MFA can update the existing receipt.
create function public.veylo_devices() returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
begin
 perform veylo_internal.require_account();
 insert into veylo_internal.sign_ins as h(account,sid,started,mfa)
 select s.user_id,s.id,s.created_at,veylo_internal.strong_session()
 from auth.sessions s
 where s.user_id=actor and s.id=(auth.jwt()->>'session_id')::uuid
   and s.created_at>=now()-interval '30 days'
   and not exists(select from veylo_internal.sign_ins prior
     where prior.account=actor and prior.sid=s.id
     and (prior.mfa or not veylo_internal.strong_session()))
 on conflict (account,sid) do update set mfa=true where excluded.mfa and not h.mfa;
 -- Clean up on access. A scheduled purge is still needed for dormant accounts.
 delete from veylo_internal.sign_ins h where h.account=actor and
   (h.started<now()-interval '30 days' or h.sid in
     (select sid from veylo_internal.sign_ins where account=actor order by started desc,sid offset 20));
 return (select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'started',s.created_at,
  'recognized',exists(select from veylo_internal.session_reviews r where r.account=s.user_id and r.observer=(auth.jwt()->>'session_id')::uuid
    and r.sid=s.id and r.reviewed_at>=now()-interval '90 days'),
  'current',s.id=(auth.jwt()->>'session_id')::uuid,'mfa',s.aal::text='aal2') order by s.created_at desc),'[]')
  from auth.sessions s where s.user_id=auth.uid() and (s.not_after is null or s.not_after>now())
  and not exists(select from veylo_internal.session_blocks b where b.account=auth.uid() and b.sid=s.id));
end;
$$;

create function public.veylo_revoke_device(target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 insert into veylo_internal.session_blocks(account,sid)
 select user_id,id from auth.sessions where user_id=auth.uid() and id=target
 and id<>(auth.jwt()->>'session_id')::uuid and (not_after is null or not_after>now())
 on conflict do nothing;
 if not found then raise exception 'Unknown session' using errcode='22023'; end if;
end;
$$;

create function public.veylo_usage() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 today date:=(now() at time zone 'UTC')::date;
begin
 perform veylo_internal.require_account();
 return (select jsonb_build_object('daily',coalesce(sum(requests) filter(where day=today),0),
   'monthly',coalesce(sum(requests),0),'enabled',(select enabled from veylo_internal.ai_limits))
   from veylo_internal.ai_usage where account=auth.uid() and day between date_trunc('month',today)::date and today);
end;
$$;
revoke all on function public.veylo_terms(text), public.veylo_usage(), public.veylo_devices(), public.veylo_revoke_device(uuid) from public,anon,authenticated;
grant execute on function public.veylo_terms(text), public.veylo_usage(), public.veylo_devices(), public.veylo_revoke_device(uuid) to authenticated;
