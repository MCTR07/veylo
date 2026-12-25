-- Per-account request reservations. Disabled until the owner enables this explicitly.
create table veylo_internal.ai_limits (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 daily int not null default 5 check(daily between 0 and 100),
 monthly int not null default 50 check(monthly between 0 and 2000)
);
insert into veylo_internal.ai_limits default values;
create table veylo_internal.ai_usage(
 account uuid references auth.users(id) on delete cascade,
 day date not null, requests int not null default 0, primary key(account,day)
);
alter table veylo_internal.ai_limits enable row level security;
alter table veylo_internal.ai_usage enable row level security;
revoke all on veylo_internal.ai_limits,veylo_internal.ai_usage from public,anon,authenticated;
create function public.veylo_ai_settings(active boolean default null, daily_limit integer default null, monthly_limit integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform veylo_internal.require_owner();
 if active is not null then
 update veylo_internal.ai_limits set enabled=active,daily=daily_limit,monthly=monthly_limit;
 insert into veylo_internal.owner_audit(actor,action,target,detail) values(auth.uid(),'ai_limits','workspace',jsonb_build_object('enabled',active,'daily',daily_limit,'monthly',monthly_limit));
 end if;
 return (select to_jsonb(l) from veylo_internal.ai_limits l);
end;
$$;
create function public.veylo_ai_reserve() returns boolean language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 today date:=(now() at time zone 'UTC')::date;
 limits veylo_internal.ai_limits;
begin
 if not veylo_internal.has_verified_session() or not veylo_internal.factor_access() or not veylo_internal.workspace_access(true) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into limits from veylo_internal.ai_limits for share;
 if not limits.enabled then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 if (select coalesce(sum(requests),0) from veylo_internal.ai_usage where account=actor and day>=date_trunc('month',today)::date)>=limits.monthly then return false; end if;
 if limits.daily=0 then return false; end if;
 insert into veylo_internal.ai_usage as u(account,day,requests) values(actor,today,1)
 on conflict(account,day) do update set requests=u.requests+1 where u.requests<limits.daily;
 return found;
end;
$$;
revoke all on function public.veylo_ai_settings(boolean,integer,integer), public.veylo_ai_reserve() from public,anon,authenticated;
grant execute on function public.veylo_ai_settings(boolean,integer,integer), public.veylo_ai_reserve() to authenticated;
