-- Grant only columns the existing Veylo client uses. Future columns stay private.
-- Existing owner RLS, verified sessions, suspension and revision checks still apply.
revoke select on table public.veylo_workspaces from public, anon, authenticated;
grant select (owner, revision, board) on table public.veylo_workspaces to authenticated;
