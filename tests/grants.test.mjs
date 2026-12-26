import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { baseline } from "./database-fixture.mjs";
import { defaults } from "../src/dailyModel.ts";

test("isolated task grants separate roles, sessions and spaces and reject stale refreshes", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const { a, b, sa, sb } = await baseline(db);
  for (const file of ["security", "ai_limits", "session_controls", "spaces"])
    await db.exec(
      await readFile("supabase/proposals/" + file + ".sql", "utf8"),
    );
  const sql = await readFile("supabase/proposals/task_grants.sql", "utf8");
  await db.exec("begin;" + sql + ";rollback;");
  assert.equal(
    (await db.query("select to_regclass('veylo_internal.task_grants') as t"))
      .rows[0].t,
    null,
  );
  await db.exec(sql);
  const user = (id, sid) =>
    db.exec(
      "reset role;set test.uid='" +
        id +
        "';set test.sid='" +
        sid +
        "';set test.aal='aal2';set role authenticated;",
    );
  const context = async (space = null) =>
    (await db.query("select public.veylo_sync_context($1) as r", [space]))
      .rows[0].r;
  const grant = async (
    op,
    version = null,
    box = null,
    frequency = null,
    uid = a,
    space = null,
  ) =>
    (
      await db.query(
        "select public.veylo_task_grant($1,$2,'Google Tasks',$3,$4,$5,$6) as r",
        [uid, space, op, version, box, frequency],
      )
    ).rows[0].r;
  await user(a, sa);
  await db.query("insert into public.veylo_workspaces(board) values($1)", [
    JSON.stringify(defaults),
  ]);
  const space = (
    await db.query(
      "insert into public.veylo_spaces(board) values($1) returning id",
      [JSON.stringify(defaults)],
    )
  ).rows[0].id;
  assert.deepEqual(await context(), { uid: a, sid: sa });
  assert.equal((await context(space)).uid, a);
  await assert.rejects(grant("get"), /permission denied/);
  await assert.rejects(
    db.query("select * from veylo_internal.task_grants"),
    /permission denied/,
  );
  await user(b, sb);
  await assert.rejects(context(space));
  await assert.rejects(context());
  await db.exec("reset role; set role anon;");
  await assert.rejects(grant("get"));
  await assert.rejects(context());
  await db.exec("reset role; set role service_role;");
  await assert.rejects(grant("begin", null, "sealed".repeat(10), 0, b, space));
  const fresh = await grant("begin", null, "sealed".repeat(10), 0);
  assert.equal(fresh.phase, "pending");
  assert.equal(await grant("get", null, null, null, a, space), null);
  await assert.rejects(
    grant("activate", crypto.randomUUID(), "secret".repeat(10), 15),
  );
  const saved = await grant("activate", fresh.version, "sealed".repeat(10), 0);
  assert.equal(saved.phase, "active");
  await assert.rejects(
    grant("activate", fresh.version, "sealed".repeat(10), 15),
  );
  await assert.rejects(grant("begin", null, "sealed".repeat(10), 0));
  await assert.rejects(grant("schedule", saved.version, null, 2));
  await assert.rejects(grant("automatic", saved.version));
  const scheduled = await grant("schedule", saved.version, null, 30);
  assert.equal(scheduled.frequency, 30);
  const reserved = await grant("read", scheduled.version);
  await assert.rejects(grant("read", reserved.version));
  const result = await grant("rotate", reserved.version, "rotated".repeat(10));
  assert.equal(result.sealed, "rotated".repeat(10));
  await assert.rejects(grant("automatic", result.version));
  await db.exec(
    "reset role;update veylo_internal.task_grants set checked_at=now()-interval '1 hour';set role service_role;",
  );
  const auto = await grant("automatic", result.version);
  await grant("remove", auto.version);
  await assert.rejects(grant("rotate", auto.version, "stale".repeat(10)));
  assert.equal(await grant("get"), null);
  await grant("begin", null, "sealed".repeat(10), 0);
  await db.exec(
    "reset role;update veylo_internal.task_grants set expires_at=now()-interval '1 hour';set role service_role;",
  );
  assert.equal(await grant("get"), null);
  await db.exec(
    "reset role;insert into veylo_internal.session_blocks(account,sid) values('" +
      a +
      "','" +
      sa +
      "');",
  );
  await user(a, sa);
  await assert.rejects(context(), /denied/);
});

import { randomBytes } from "node:crypto";
import sync from "../api/task-sync.js";
test("task API and staged functions round-trip with isolated PostgreSQL and reject a blocked session", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const { a, b, sa, sb } = await baseline(db);
  for (const name of [
    "security",
    "ai_limits",
    "session_controls",
    "spaces",
    "task_grants",
  ])
    await db.exec(
      await readFile("supabase/proposals/" + name + ".sql", "utf8"),
    );
  async function login(uid, sid) {
    await db.exec(
      "reset role;set test.uid='" +
        uid +
        "';set test.sid='" +
        sid +
        "';set test.aal='aal2';set role authenticated;",
    );
  }
  for (const [uid, sid] of [
    [a, sa],
    [b, sb],
  ]) {
    await login(uid, sid);
    await db.query("insert into public.veylo_workspaces(board) values($1)", [
      JSON.stringify(defaults),
    ]);
  }
  Object.assign(process.env, {
    VERCEL_ENV: "preview",
    VEYLO_STAGING_URL: "https://stage.supabase.co",
    VEYLO_STAGING_PUBLISHABLE_KEY: "sb_publishable_stage",
    VITE_TASK_SYNC: "enabled",
    VITE_WORKSPACE_MFA: "enabled",
    VEYLO_SYNC_ORIGIN: "https://qa.invalid",
    VEYLO_SYNC_DB_SECRET: "sb_secret_" + crypto.randomUUID(),
    VEYLO_SYNC_KEY: randomBytes(32).toString("base64url"),
    VEYLO_GOOGLE_SYNC_ID: "qa",
    VEYLO_GOOGLE_SYNC_SECRET: crypto.randomUUID(),
  });
  const authorizations = [];
  const refresh = crypto.randomUUID();
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    if (url.hostname === "stage.supabase.co") {
      const args = JSON.parse(options.body);
      if (url.pathname.endsWith("/veylo_sync_context")) {
        if (options.headers.Authorization === "Bearer account-a")
          await login(a, sa);
        else await login(b, sb);
        return Response.json(
          (
            await db.query("select public.veylo_sync_context($1) as result", [
              args.board_id,
            ])
          ).rows[0].result,
        );
      }
      assert.equal(options.headers.apikey, process.env.VEYLO_SYNC_DB_SECRET);
      await db.exec("reset role;set role service_role");
      return Response.json(
        (
          await db.query(
            "select public.veylo_task_grant($1,$2,$3,$4,$5,$6,$7) as result",
            [
              args.person,
              args.board_id,
              args.service,
              args.operation,
              args.expected,
              args.envelope,
              args.cadence,
            ],
          )
        ).rows[0].result,
      );
    }
    if (url.hostname === "oauth2.googleapis.com") {
      const payload = new URLSearchParams(options.body);
      authorizations.push(payload.get("grant_type"));
      if (payload.has("refresh_token"))
        assert.equal(payload.get("refresh_token"), refresh);
      return Response.json({
        scope: "https://www.googleapis.com/auth/tasks.readonly",
        refresh_token: refresh,
        access_token: crypto.randomUUID(),
      });
    }
    assert.equal(url.hostname, "tasks.googleapis.com");
    return Response.json({ items: [{ id: "source", title: "Exercise" }] });
  });
  async function run(action, fields = {}, who = "a") {
    const response = {
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(data) {
        this.data = data;
      },
    };
    await sync(
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://qa.invalid",
          host: "qa.invalid",
          authorization: "Bearer account-" + who,
        },
        body: { service: "Google Tasks", space: null, action, ...fields },
      },
      response,
    );
    return response;
  }
  const start = await run("start");
  const state = new URL(start.data.url).searchParams.get("state");
  assert.equal(
    (await run("finish", { state, code: "reply" })).data.connected,
    true,
  );
  assert.equal((await run("schedule", { frequency: 30 })).data.frequency, 30);
  assert.equal((await run("status", {}, "b")).data.connected, false);
  assert.equal((await run("read", {}, "b")).code, 409);
  assert.deepEqual((await run("automatic")).data.tasks, [
    { id: "source", title: "Exercise" },
  ]);
  assert.equal((await run("automatic")).code, 409);
  await db.exec(
    "reset role;insert into veylo_internal.session_blocks(account,sid) values('" +
      a +
      "','" +
      sa +
      "')",
  );
  assert.notEqual((await run("status")).code, 200);
  assert.deepEqual(authorizations, ["authorization_code", "refresh_token"]);
  await db.exec("reset role");
  const rows = (await db.query("select * from veylo_internal.task_grants"))
    .rows;
  assert.equal(rows.length, 1);
  assert.ok(!JSON.stringify(rows).includes(refresh));
  assert.equal(rows[0].owner, a);
});
