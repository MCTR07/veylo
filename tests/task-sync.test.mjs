import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import sync from "../api/task-sync.js";
const origin = "https://preview.example.test";
const uid = crypto.randomUUID(),
  sid = crypto.randomUUID();
const google = "Google Tasks";
function setup(t, service = google) {
  const env = {
    VERCEL_ENV: "preview",
    VEYLO_STAGING_URL: "https://stage.supabase.co",
    VEYLO_STAGING_PUBLISHABLE_KEY: "sb_publishable_test",
    VITE_TASK_SYNC: "enabled",
    VITE_WORKSPACE_MFA: "enabled",
    VEYLO_SYNC_ORIGIN: origin,
    VEYLO_SYNC_DB_SECRET: "sb_secret_" + crypto.randomUUID(),
    VEYLO_SYNC_KEY: randomBytes(32).toString("base64url"),
    VEYLO_GOOGLE_SYNC_ID: "test-google",
    VEYLO_GOOGLE_SYNC_SECRET: crypto.randomUUID(),
    VEYLO_MICROSOFT_SYNC_ID: "test-ad",
    VEYLO_MICROSOFT_SYNC_SECRET: crypto.randomUUID(),
  };
  Object.assign(process.env, env);
  const state = {
    ctx: { uid, sid },
    grant: null,
    provider: [],
    data: [],
    exchanges: [],
    expired: false,
  };
  const privateAccess = crypto.randomUUID(),
    privateRefresh = crypto.randomUUID();
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    assert.equal(options.redirect, "error");
    if (url.hostname === "stage.supabase.co") {
      assert.equal(url.protocol, "https:");
      const data = JSON.parse(options.body);
      if (url.pathname.endsWith("/veylo_sync_context")) {
        assert.equal(options.headers.Authorization, "Bearer user-jwt");
        assert.equal(options.headers.apikey, env.VEYLO_STAGING_PUBLISHABLE_KEY);
        if (!state.ctx) return new Response(null, { status: 403 });
        return Response.json(state.ctx);
      }
      assert.equal(url.pathname, "/rest/v1/rpc/veylo_task_grant");
      assert.equal(options.headers.apikey, env.VEYLO_SYNC_DB_SECRET);
      assert.equal(options.headers.Authorization, undefined);
      assert.equal(data.person, state.ctx.uid);
      assert.equal(data.service, service);
      if (data.operation === "remove") state.grant = null;
      else if (data.operation !== "get") {
        if (
          data.operation !== "begin" &&
          data.expected !== state.grant?.version
        )
          return new Response(null, { status: 409 });
        state.grant = {
          sealed: data.envelope || state.grant.sealed,
          phase: data.operation === "begin" ? "pending" : "active",
          version: crypto.randomUUID(),
          frequency: data.cadence ?? state.grant?.frequency ?? 0,
          checked_at: null,
          expires_at: "2027-02-01",
        };
        assert.ok(!state.grant.sealed.includes(privateRefresh));
      }
      return Response.json(state.grant);
    }
    state.provider.push(url.hostname);
    if (
      url.hostname === "oauth2.googleapis.com" ||
      url.hostname === "login.microsoftonline.com"
    ) {
      const body = new URLSearchParams(options.body);
      if (url.pathname.endsWith("revoke")) {
        assert.equal(body.get("token"), privateRefresh);
        return new Response("");
      }
      state.exchanges.push(body);
      assert.equal(
        body.get("client_secret"),
        service === google
          ? env.VEYLO_GOOGLE_SYNC_SECRET
          : env.VEYLO_MICROSOFT_SYNC_SECRET,
      );
      if (body.get("grant_type") === "refresh_token")
        assert.equal(body.get("refresh_token"), privateRefresh);
      if (state.expired)
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      return Response.json({
        access_token: privateAccess,
        refresh_token: privateRefresh,
        scope: state.badScope
          ? "Tasks.ReadWrite"
          : service === google
            ? "https://www.googleapis.com/auth/tasks.readonly"
            : "Tasks.Read",
      });
    }
    assert.equal(options.headers.Authorization, "Bearer " + privateAccess);
    state.data.push(url);
    if (state.badPage)
      return Response.json({
        value: [],
        "@odata.nextLink": "https://other.invalid/tasks",
      });
    if (url.pathname.endsWith("/todo/lists"))
      return Response.json({ value: [{ id: "list" }] });
    if (service === google && !url.searchParams.has("pageToken"))
      return Response.json({ items: [], nextPageToken: "page-2" });
    return Response.json({
      items: [
        {
          id: "task",
          title: "Review",
          status: "completed",
          notes: "unrequested notes",
          password: "redact",
        },
      ],
    });
  });
  async function call(body, headers = {}, method = "POST") {
    const req = {
      headers: {
        host: new URL(origin).host,
        origin,
        authorization: "Bearer user-jwt",
        "content-type": "application/json",
        ...headers,
      },
      body: { service, space: null, ...body },
      method,
    };
    const res = {
      setHeader() {},
      status(n) {
        this.code = n;
        return this;
      },
      json(v) {
        this.data = v;
      },
    };
    await sync(req, res);
    for (const key of [
      privateAccess,
      privateRefresh,
      env.VEYLO_SYNC_DB_SECRET,
      env.VEYLO_SYNC_KEY,
      env.VEYLO_GOOGLE_SYNC_SECRET,
      env.VEYLO_MICROSOFT_SYNC_SECRET,
      "unrequested notes",
      "redact",
    ])
      assert.ok(!JSON.stringify(res.data).includes(key));
    return res;
  }
  async function start() {
    const started = await call({ action: "start" });
    assert.equal(started.code, 200);
    const url = new URL(started.data.url);
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(
      url.origin,
      service === google
        ? "https://accounts.google.com"
        : "https://login.microsoftonline.com",
    );
    assert.ok(!url.searchParams.get("scope").includes("Write"));
    return url.searchParams;
  }
  async function connect() {
    const p = await start();
    const body = { action: "finish", state: p.get("state"), code: "reply" };
    const result = await call(body);
    assert.ok(result.data.connected);
    assert.equal(
      createHash("sha256")
        .update(state.exchanges[0].get("code_verifier"))
        .digest("base64url"),
      p.get("code_challenge"),
    );
    assert.notEqual((await call(body)).code, 200);
    assert.equal(state.exchanges.length, 1);
  }
  return { call, connect, state, start };
}
for (const name of [google, "Microsoft To Do", "Planner"])
  test(
    name +
      " has isolated PKCE, read-only scope, renewal, scheduling and disconnect",
    async (t) => {
      const { call, connect, state } = setup(t, name);
      await connect();
      assert.equal(
        (await call({ action: "schedule", frequency: 15 })).data.frequency,
        15,
      );
      const result = await call({ action: "read" });
      assert.equal(result.code, 200);
      assert.deepEqual(result.data.tasks, [
        { id: "task", title: "Review", status: "completed" },
      ]);
      assert.equal(state.data.length, name === "Planner" ? 1 : 2);
      assert.equal(state.exchanges.length, 2);
      assert.equal(
        (await call({ action: "remove", revoke: name === google })).data
          .connected,
        false,
      );
      assert.equal(state.grant, null);
      assert.notEqual((await call({ action: "read" })).code, 200);
    },
  );
test("foreign, suspended, unconfigured or production callers cannot start a grant", async (t) => {
  const { call, state } = setup(t);
  const body = { action: "start" };
  for (const h of [
    { origin: "https://other.invalid" },
    { host: "other.invalid" },
    { authorization: "" },
    { "content-type": "text/plain" },
  ])
    assert.notEqual((await call(body, h)).code, 200);
  for (const b of [
    { ...body, person: uid },
    { ...body, service: "Gmail" },
    { ...body, space: "text" },
  ])
    assert.notEqual((await call(b)).code, 200);
  assert.notEqual((await call(body, {}, "GET")).code, 200);
  state.ctx = null;
  assert.notEqual((await call(body)).code, 200);
  state.ctx = { uid, sid };
  process.env.VERCEL_ENV = "production";
  assert.notEqual((await call(body)).code, 200);
  assert.equal(state.grant, null);
});
test("wrong state, account, session, modified data and broad consent never activate a grant", async (t) => {
  const { call, state, start } = setup(t);
  const p = await start(),
    body = { action: "finish", code: "reply", state: p.get("state") };
  for (const ctx of [
    { uid, sid: crypto.randomUUID() },
    { uid: crypto.randomUUID(), sid },
  ]) {
    state.ctx = ctx;
    assert.notEqual((await call(body)).code, 200);
  }
  state.ctx = { uid, sid };
  assert.notEqual((await call({ ...body, state: "invalid" })).code, 200);
  const original = state.grant.sealed;
  state.grant.sealed = "invalid";
  assert.notEqual((await call(body)).code, 200);
  assert.equal(state.provider.length, 0);
  state.grant.sealed = original;
  state.badScope = true;
  assert.notEqual((await call(body)).code, 200);
  assert.ok(state.grant?.phase !== "active");
});
test("revoked refresh grants cannot be read or repeatedly retried", async (t) => {
  const { call, state, connect } = setup(t);
  await connect();
  state.expired = true;
  assert.notEqual((await call({ action: "read" })).code, 200);
  assert.equal(state.grant, null);
});
test("ordinary users cannot choose a pagination host", async (t) => {
  const { call, state, connect } = setup(t, "Planner");
  await connect();
  state.badPage = true;
  assert.notEqual((await call({ action: "read" })).code, 200);
  assert.ok(!state.provider.includes("other.invalid"));
});

test("a gap in configuration, missing authentication or unsolicited permission stays closed", async (t) => {
  const { call, state } = setup(t, "Microsoft To Do");
  for (const payload of [
    { action: "schedule", frequency: 5 },
    { action: "remove", revoke: true },
    { action: "finish", code: "test", state: "test" },
  ])
    assert.equal((await call(payload)).code, 400);
  for (const name of [
    "VEYLO_SYNC_KEY",
    "VEYLO_SYNC_DB_SECRET",
    "VEYLO_MICROSOFT_SYNC_SECRET",
    "VITE_WORKSPACE_MFA",
    "VITE_TASK_SYNC",
  ]) {
    const saved = process.env[name];
    delete process.env[name];
    assert.equal((await call({ action: "start" })).code, 503);
    process.env[name] = saved;
  }
  assert.equal(state.provider.length, 0);
});

test("the staged server feed limits rate retries, loops, malformed IDs and response size", async (t) => {
  const { taskFeed } = await import("../lib/taskFeed.js");
  let calls = 0;
  const mock = t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return new Response(null, { status: 429, headers: { "retry-after": "0" } });
  });
  await assert.rejects(taskFeed(google, "test"));
  assert.equal(calls, 3);
  mock.mock.mockImplementation(async () =>
    Response.json({ items: [], nextPageToken: "repeated" }),
  );
  await assert.rejects(taskFeed(google, "test"));
  mock.mock.mockImplementation(async () =>
    Response.json({ value: [{ id: "/invalid" }] }),
  );
  await assert.rejects(taskFeed("Microsoft To Do", "test"));
  mock.mock.mockImplementation(async () =>
    Response.json({ items: [] }, { headers: { "Content-Length": "3000000" } }),
  );
  await assert.rejects(taskFeed(google, "test"));
});
