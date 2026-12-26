import { readFile } from "node:fs/promises";
export async function baseline(db) {
  const a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    c = crypto.randomUUID(),
    sa = crypto.randomUUID(),
    sb = crypto.randomUUID(),
    sc = crypto.randomUUID();
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,created_at timestamptz default now(),last_sign_in_at timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),aal text,not_after timestamptz);
 create table auth.mfa_factors(user_id uuid,status text,factor_type text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('test.sid',true),'aal',current_setting('test.aal',true),'client_id',nullif(current_setting('test.client',true),''))$$;
 grant usage on schema auth to authenticated;
 insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values ('${a}','owner@example.test',now(),now()),('${b}','user@example.test',now(),now()),('${c}','other@example.test',now(),null);
 insert into auth.sessions(id,user_id,aal) values ('${sa}','${a}','aal2'),('${sb}','${b}','aal2'),('${sc}','${c}','aal1');
 insert into auth.mfa_factors values ('${a}','verified','totp'),('${b}','verified','totp');`);
  for (const f of [
    "20261224000001_workspaces",
    "20261225000001_self_delete",
    "20261225000002_workspace_guard",
    "20261225000003_owner_control",
    "20261225000004_workspace_columns",
  ])
    await db.exec(await readFile("supabase/migrations/" + f + ".sql", "utf8"));
  return { a, b, c, sa, sb, sc };
}
