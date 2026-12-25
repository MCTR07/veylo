-- Additive, staging only. The existing primary workspace remains in place.
create table public.veylo_spaces(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 revision integer not null default 1 check(revision>0),
 board jsonb not null check(jsonb_array_length(board->'groups')>0 and
   jsonb_typeof(board->'name')='string' and length(btrim(board->>'name')) between 1 and 120),
 label text generated always as (left(board->>'name',120)) stored not null,
 created_at timestamptz not null default now()
);
create index veylo_spaces_by_owner on public.veylo_spaces(owner,id);
alter table public.veylo_spaces enable row level security;
revoke all on public.veylo_spaces from public,anon,authenticated;
grant select(id,owner,revision,label,board),insert(board),update(board,revision) on public.veylo_spaces to authenticated;
create trigger validate_space before insert or update on public.veylo_spaces
 for each row execute function veylo_internal.guard_workspace();
create policy member on public.veylo_spaces for all to authenticated
 using (owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy active_space on public.veylo_spaces as restrictive for all to authenticated
 using ((select veylo_internal.has_verified_session()) and (select veylo_internal.factor_access()) and (select veylo_internal.workspace_access(false)))
 with check ((select veylo_internal.has_verified_session()) and (select veylo_internal.factor_access()) and (select veylo_internal.workspace_access(true)));
