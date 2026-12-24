import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("workspace privacy, ownership and stale writes", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 create table auth.users(id uuid primary key);
 grant usage on schema auth to authenticated;`);
  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  await db.exec(`insert into auth.users values ('${a}'),('${b}')`);
  await db.exec(
    await readFile("supabase/migrations/20261224000001_workspaces.sql", "utf8"),
  );
  const attempt = `insert into public.veylo_workspaces(board) values ('{"items":[],"groups":[{}]}')`;
  await db.exec("set role anon");
  await assert.rejects(
    db.query("select * from veylo_workspaces"),
    /permission denied/,
  );
  await assert.rejects(db.query(attempt), /permission denied/);
  await db.exec(`set role authenticated;set test.uid='${a}'`);
  await db.query(attempt);
  assert.equal(
    (await db.query("select * from veylo_workspaces")).rows[0].owner,
    a,
  );
  const write =
    "update veylo_workspaces set revision=revision+1 where revision=1";
  assert.equal((await db.query(write)).affectedRows, 1);
  assert.equal((await db.query(write)).affectedRows, 0);
  await db.exec(`set test.uid='${b}'`);
  assert.equal(
    (await db.query("select * from veylo_workspaces")).rows.length,
    0,
  );
  assert.equal(
    (await db.query("update veylo_workspaces set revision=3")).affectedRows,
    0,
  );
  await assert.rejects(
    db.query(`insert into veylo_workspaces(owner,board) values ('${a}','{}')`),
    /permission denied|row-level security/,
  );
  await db.query(attempt);
  await assert.rejects(
    db.query(`update veylo_workspaces set owner='${a}'`),
    /permission denied|row-level security/,
  );
  await assert.rejects(
    db.query("delete from veylo_workspaces"),
    /permission denied/,
  );
  const session = crypto.randomUUID();
  await db.exec(`reset role;
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
 insert into auth.sessions values ('${session}','${b}',now()-interval '10 minutes');
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id','${session}'::text)$$`);
  await db.exec(
    await readFile(
      "supabase/migrations/20261225000001_self_delete.sql",
      "utf8",
    ),
  );
  const del = "select public.veylo_delete_self('DELETE')";
  await db.exec("set role anon");
  await assert.rejects(db.query(del), /permission denied/);
  await db.exec("set role authenticated");
  await assert.rejects(db.query(del), /fresh sign-in/);
  await db.exec(
    `reset role;update auth.sessions set created_at=now(); set role authenticated; set test.uid='${a}'`,
  );
  await assert.rejects(db.query(del), /fresh sign-in/);
  await db.exec(`set test.uid='${b}'`);
  await assert.rejects(
    db.query("select public.veylo_delete_self(null)"),
    /fresh sign-in/,
  );
  await db.query(del);
  await db.exec("reset role");
  assert.deepEqual(
    (await db.query("select owner from veylo_workspaces")).rows,
    [{ owner: a }],
  );
});
