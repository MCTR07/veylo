import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { defaults, legacy } from "../src/dailyModel.ts";
test("server validation, verified sessions and write revisions", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const id = crypto.randomUUID(),
    sid = crypto.randomUUID();
  await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid);
 insert into auth.users values ('${id}',null);
 insert into auth.sessions values ('${sid}','${id}');
 create function auth.uid() returns uuid language sql as $$select '${id}'::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('session_id','${sid}'::text)$$;
 grant usage on schema auth to authenticated;`);
  for (const name of [
    "20261224000001_workspaces",
    "20261225000002_workspace_guard",
  ])
    await db.exec(
      await readFile("supabase/migrations/" + name + ".sql", "utf8"),
    );
  await db.exec("set role authenticated");
  const insert = (record) =>
    db.query("insert into public.veylo_workspaces(board) values($1)", [
      JSON.stringify(record),
    ]);
  await assert.rejects(insert(defaults), /Verified session/);
  await db.exec(
    "reset role;update auth.users set email_confirmed_at=now();set role authenticated",
  );
  const profile = { name: "A", theme: "system", days: [1, 2, 3] };
  for (const bad of [
    { role: "admin" },
    { profile: { ...profile, photo: "https://example.com" } },
    { profile: { ...profile, photo: "data:image/jpeg;base64,ZmFrZQ==" } },
    { items: [{ ...legacy.items[0], priority: 8 }] },
    { items: [{}] },
  ])
    await assert.rejects(insert({ ...defaults, ...bad }), /Invalid/);
  await insert({ ...defaults, profile });
  const write =
    "update public.veylo_workspaces set revision=revision+1, board=$1";
  await db.query(write, [JSON.stringify(legacy)]);
  await assert.rejects(
    db.query("update public.veylo_workspaces set revision=9"),
    /revision/,
  );
  await db.exec("reset role;delete from auth.sessions;set role authenticated");
  assert.equal(
    (await db.query("select * from public.veylo_workspaces")).rows.length,
    0,
  );
  assert.equal(
    (await db.query(write, [JSON.stringify(defaults)])).affectedRows,
    0,
  );
});
