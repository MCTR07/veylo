import test from "node:test";
import assert from "node:assert/strict";
import assist from "../api/assist.js";
test("assistant checks consent, authentication and quota before contacting provider", async (t) => {
  const res = {
    setHeader() {},
    status(s) {
      this.code = s;
      return this;
    },
    json(d) {
      this.data = d;
    },
  };
  const req = {
    method: "POST",
    body: { mode: "briefing", prompt: "test" },
    headers: {
      origin: "https://qa.invalid",
      host: "qa.invalid",
      "content-type": "application/json",
    },
  };
  Object.assign(process.env, {
    VEYLO_AI_PROVIDER: "Test",
    VEYLO_AI_URL: "https://example.invalid/chat",
    VEYLO_AI_KEY: "server-test",
    VEYLO_AI_MODEL: "example",
    VITE_SUPABASE_URL: "https://veylotest.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  });
  let allowed = false,
    requests = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.includes("/rpc/")) return Response.json(allowed);
    requests++;
    assert.equal(opts.headers.Authorization, "Bearer server-test");
    return Response.json({ choices: [{ message: { content: "hello" } }] });
  });
  await assist(req, res);
  assert.equal(res.code, 400);
  req.body.consent = "Test";
  await assist(req, res);
  assert.equal(res.code, 401);
  req.headers.authorization = "Bearer user-test";
  await assist(req, res);
  assert.equal(res.code, 429);
  assert.equal(requests, 0);
  allowed = true;
  await assist(req, res);
  assert.equal(res.data.answer, "hello");
  assert.equal(requests, 1);
});
