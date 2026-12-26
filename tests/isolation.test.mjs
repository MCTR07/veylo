import test from "node:test";
import assert from "node:assert/strict";
import { backend } from "../lib/environment.js";

test("preview and local builds cannot inherit the live database, even via a staging alias", () => {
  const live = {
    VITE_SUPABASE_URL: "https://bkspezbfoegzzmmlwqwk.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_placeholder",
  };
  assert.equal(backend(live), null);
  assert.equal(backend({ ...live, VERCEL_ENV: "preview" }), null);
  assert.equal(
    backend({
      ...live,
      VERCEL_ENV: "preview",
      VEYLO_STAGING_URL: live.VITE_SUPABASE_URL,
      VEYLO_STAGING_PUBLISHABLE_KEY: live.VITE_SUPABASE_PUBLISHABLE_KEY,
    }),
    null,
  );
  assert.equal(
    backend({ ...live, VERCEL_ENV: "production" }).url,
    live.VITE_SUPABASE_URL,
  );
  assert.equal(
    backend({
      ...live,
      VERCEL_ENV: "preview",
      VEYLO_STAGING_URL: "https://stage.supabase.co",
      VEYLO_STAGING_PUBLISHABLE_KEY: "sb_publishable_stage",
    }).url,
    "https://stage.supabase.co",
  );
  assert.equal(
    backend({ ...live, VITE_SUPABASE_URL: "https://veylotest.supabase.co" })
      .url,
    "https://veylotest.supabase.co",
  );
});
test("optional credentials and grant management require isolated configuration and coordinated MFA", async () => {
  const { stagingAuth } = await import("../lib/environment.js");
  const env = {
    VITE_SUPABASE_URL: "https://veylotest.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    VITE_PASSKEYS: "enabled",
    VITE_APP_GRANTS: "enabled",
    VITE_WORKSPACE_MFA: "enabled",
  };
  const off = { passkeys: false, grants: false };
  assert.deepEqual(stagingAuth(env), { passkeys: true, grants: true });
  assert.deepEqual(stagingAuth({ ...env, VITE_PASSKEYS: "" }), {
    passkeys: false,
    grants: true,
  });
  assert.deepEqual(stagingAuth({ ...env, VITE_APP_GRANTS: "" }), {
    passkeys: true,
    grants: false,
  });
  assert.deepEqual(
    stagingAuth({
      ...env,
      VERCEL_ENV: "production",
      VITE_SUPABASE_URL: "https://bkspezbfoegzzmmlwqwk.supabase.co",
    }),
    off,
  );
  assert.deepEqual(stagingAuth({ ...env, VERCEL_ENV: "preview" }), off);
  assert.deepEqual(stagingAuth({ ...env, VITE_WORKSPACE_MFA: "" }), off);
});
