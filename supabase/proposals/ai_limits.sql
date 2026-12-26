-- Isolated staging. Per-account and platform-wide reservations. Off by default.
create table veylo_internal.ai_limits (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 daily int not null default 5 check(daily between 0 and 100),
 monthly int not null default 50 check(monthly between 0 and 2000),
 platform_daily int not null default 100 check(platform_daily between 0 and 100000),
 platform_monthly int not null default 2000 check(platform_monthly between 0 and 3000000)
);
insert into veylo_internal.ai_limits default values;
create table veylo_internal.ai_usage(
 account uuid references auth.users(id) on delete cascade,
 day date not null, requests int not null default 0, primary key(account,day)
);
-- Anonymous daily totals retain reservations even if an account is removed.
create table veylo_internal.ai_totals(
 day date primary key, requests int not null check(requests>0)
);
alter table veylo_internal.ai_limits enable row level security;
alter table veylo_internal.ai_usage enable row level security;
alter table veylo_internal.ai_totals enable row level security;
revoke all on veylo_internal.ai_limits,veylo_internal.ai_usage,veylo_internal.ai_totals from public,anon,authenticated;
create function public.veylo_ai_settings(active boolean default null,daily_limit integer default null,monthly_limit integer default null,
 shared_daily integer default null,shared_monthly integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date:=(now() at time zone 'UTC')::date;
 counts jsonb;
begin
 perform veylo_internal.require_owner();
 if active is not null then
   update veylo_internal.ai_limits set enabled=active,daily=daily_limit,monthly=monthly_limit,
      platform_daily=coalesce(shared_daily,platform_daily),platform_monthly=coalesce(shared_monthly,platform_monthly);
   insert into veylo_internal.owner_audit(actor,action,target,detail)
      select auth.uid(),'ai_limits','workspace',to_jsonb(l)-'singleton' from veylo_internal.ai_limits l;
 end if;
 select jsonb_build_object('used_today',coalesce(sum(requests) filter(where day=today),0),'used_month',coalesce(sum(requests),0))
    into counts from veylo_internal.ai_totals where day between date_trunc('month',today)::date and today;
 return (select to_jsonb(l)||counts from veylo_internal.ai_limits l);
end;
$$;
create function public.veylo_ai_reserve() returns boolean language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 today date:=(now() at time zone 'UTC')::date;
 limits veylo_internal.ai_limits;
begin
 if not veylo_internal.has_verified_session() or not veylo_internal.factor_access() or not veylo_internal.workspace_access(true) then raise exception 'Access denied' using errcode='42501'; end if;
 -- Serialize this small critical section across accounts. Never hold the
 -- database transaction open while waiting for a model response.
 select * into strict limits from veylo_internal.ai_limits for update;
 if not limits.enabled or limits.daily=0 then return false; end if;
 if (select coalesce(sum(requests),0)>=limits.platform_monthly
     or coalesce(sum(requests) filter(where day=today),0)>=limits.platform_daily
     from veylo_internal.ai_totals where day between date_trunc('month',today)::date and today)
      then return false; end if;
 if (select coalesce(sum(requests),0) from veylo_internal.ai_usage where account=actor and day between date_trunc('month',today)::date and today)>=limits.monthly then return false; end if;
 insert into veylo_internal.ai_usage as u(account,day,requests) values(actor,today,1)
 on conflict(account,day) do update set requests=u.requests+1 where u.requests<limits.daily;
 if not found then return false; end if;
 insert into veylo_internal.ai_totals as t(day,requests) values(today,1)
 on conflict(day) do update set requests=t.requests+1;
 return true;
end;
$$;
revoke all on function public.veylo_ai_settings(boolean,integer,integer,integer,integer), public.veylo_ai_reserve() from public,anon,authenticated;
grant execute on function public.veylo_ai_settings(boolean,integer,integer,integer,integer), public.veylo_ai_reserve() to authenticated;
