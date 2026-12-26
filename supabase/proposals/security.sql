-- Staging only. Apply after reviewing the rollout with the owner.
create table veylo_internal.delegates (
 slot smallint primary key check(slot between 1 and 3),
 user_id uuid unique not null references auth.users(id) on delete cascade,
 analytics boolean not null, notices boolean not null,
 capabilities text[] not null default '{}' check (capabilities <@ array['users','support','tickets','features','audit']::text[] and cardinality(capabilities)<=5),
 check (analytics or notices or cardinality(capabilities)>0)
);
alter table veylo_internal.delegates enable row level security;
revoke all on veylo_internal.delegates from public,anon,authenticated;

create function veylo_internal.strong_session() returns boolean
language sql stable security definer set search_path='' as $$
 select veylo_internal.has_verified_session() and veylo_internal.workspace_access(false)
 and coalesce(auth.jwt()->>'aal','')='aal2'
 and exists(select from auth.sessions where user_id=auth.uid() and id=(auth.jwt()->>'session_id')::uuid
   and aal::text='aal2' and (not_after is null or not_after>now()))
 and exists(select from auth.mfa_factors where user_id=auth.uid() and status::text='verified' and factor_type::text='totp');
$$;
revoke all on function veylo_internal.strong_session() from public,anon,authenticated;

create function public.veylo_security() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 strong boolean:=veylo_internal.strong_session();
 result jsonb;
begin
 if not veylo_internal.has_verified_session() or not veylo_internal.workspace_access(false) then raise exception 'Sign in required' using errcode='42501'; end if;
 result:=jsonb_build_object('strong',strong,'support',to_regclass('veylo_internal.requests') is not null,'sessions',(select count(*) from auth.sessions where user_id=auth.uid() and (not_after is null or not_after>now())),
 'last', (select last_sign_in_at from auth.users where id=auth.uid()));
 if strong and veylo_internal.is_owner() then
   result:=result||jsonb_build_object('admins',coalesce((select jsonb_agg(jsonb_build_object('id',d.user_id,'email',u.email,'analytics',d.analytics,'notices',d.notices,'capabilities',d.capabilities)) from veylo_internal.delegates d join auth.users u on u.id=d.user_id),'[]'::jsonb));
 elsif strong then
   result:=result||coalesce((select jsonb_build_object('notices',notices,'capabilities',capabilities,'accounts',case when analytics then (select count(*) from auth.users) end) from veylo_internal.delegates where user_id=auth.uid()),'{}'::jsonb);
 end if;
 return result;
end;
$$;

create function public.veylo_delegate(target uuid, verified_email text, analytics boolean, notices boolean, capabilities text[] default '{}') returns void
language plpgsql security definer set search_path='' as $$
declare
 available smallint;
begin
 perform veylo_internal.require_owner();
 perform 1 from veylo_internal.control_settings for update;
 if target is null or target=auth.uid() or analytics is null or notices is null
    or capabilities is null or cardinality(capabilities)>5 or not (capabilities <@ array['users','support','tickets','features','audit']::text[])
    or array_position(capabilities,null) is not null then
 raise exception 'Invalid target' using errcode='22023'; end if;
 if analytics or notices or cardinality(capabilities)>0 then
   if not exists(select from auth.users where id=target and lower(email)=lower(verified_email) and email_confirmed_at is not null)
     or exists(select from veylo_internal.suspended_accounts where user_id=target)
   then raise exception 'Verified account required' using errcode='22023'; end if;
   select slot into available from veylo_internal.delegates where user_id=target;
   if available is null then
     select n into available from generate_series(1,3) n where not exists(select from veylo_internal.delegates d where d.slot=n) order by n limit 1;
   end if;
   if available is null then raise exception 'All three seats in use' using errcode='22023';end if;
   insert into veylo_internal.delegates values(available,target,analytics,notices,capabilities)
   on conflict(user_id) do update set analytics=excluded.analytics, notices=excluded.notices,capabilities=excluded.capabilities;
 else
   delete from veylo_internal.delegates where user_id=target;
   if not found then raise exception 'Unknown delegate'; end if;
 end if;
 insert into veylo_internal.owner_audit(actor,action,target,detail) values(auth.uid(),'delegation',target::text,jsonb_build_object('analytics',analytics,'notices',notices,'capabilities',capabilities));
end;
$$;

create function public.veylo_delegate_publish(message text) returns void
language plpgsql security definer set search_path='' as $$
declare notice uuid;
begin
 perform 1 from veylo_internal.control_settings for update;
 if not veylo_internal.strong_session() or not veylo_internal.workspace_access(true) or not exists(select from veylo_internal.delegates where user_id=auth.uid() and notices) then
 raise exception 'Permission required' using errcode='42501'; end if;
 insert into veylo_internal.announcements(body) values(btrim(message)) returning id into notice;
 insert into veylo_internal.owner_audit(actor,action,target) values(auth.uid(),'delegate_publish',notice::text);
end;
$$;
revoke all on function public.veylo_security(),public.veylo_delegate(uuid,text,boolean,boolean,text[]),public.veylo_delegate_publish(text) from public,anon,authenticated;
grant execute on function public.veylo_security(),public.veylo_delegate(uuid,text,boolean,boolean,text[]),public.veylo_delegate_publish(text) to authenticated;

-- Require TOTP assurance on cloud access for accounts that enrolled a factor.
-- Roll out with the client challenge screen and tested recovery procedures.
create function veylo_internal.factor_access() returns boolean
language sql stable security definer set search_path='' as $$
 select not exists(select from auth.mfa_factors where user_id=auth.uid() and status::text='verified' and factor_type::text='totp')
 or veylo_internal.strong_session();
$$;
revoke all on function veylo_internal.factor_access() from public,anon;
grant execute on function veylo_internal.factor_access() to authenticated;
create policy workspace_mfa on public.veylo_workspaces as restrictive for all to authenticated
 using ((select veylo_internal.factor_access())) with check ((select veylo_internal.factor_access()));
create or replace function public.veylo_delete_self(confirmation text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if confirmation is distinct from 'DELETE' or not veylo_internal.has_verified_session() or not veylo_internal.workspace_access(true) or not veylo_internal.factor_access()
 or not exists(select from auth.sessions where id=(auth.jwt()->>'session_id')::uuid and user_id=auth.uid() and created_at>now()-interval '5 minutes') then
 raise exception 'Fresh verified sign-in required' using errcode='42501';
 end if;
 delete from auth.users where id=auth.uid();
end;
$$;
