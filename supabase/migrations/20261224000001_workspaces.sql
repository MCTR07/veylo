create table public.veylo_workspaces (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision > 0),
  board jsonb not null check (
    jsonb_typeof(board) = 'object' and board ?& array['items','groups']
    and jsonb_typeof(board->'items') = 'array'
    and jsonb_typeof(board->'groups') = 'array'
    and jsonb_array_length(board->'groups') > 0
    and octet_length(board::text) <= 2000000
  )
);
alter table public.veylo_workspaces enable row level security;
revoke all on public.veylo_workspaces from public,anon,authenticated;
grant select,insert(board),update(board,revision) on public.veylo_workspaces to authenticated;
create policy read_own on public.veylo_workspaces for select to authenticated using ((select auth.uid())=owner);
create policy create_own on public.veylo_workspaces for insert to authenticated with check ((select auth.uid())=owner);
create policy write_own on public.veylo_workspaces for update to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
