import test from "node:test";
import assert from "node:assert/strict";
import * as settings from "../lib/environment.js";
import { expired, idleLimit, forgetIdleAccount } from "../src/limits.ts";

test("an omitted MFA flag never allows a hosted project to open a cached workspace without a session check", () => {
  const local = {
    VITE_SUPABASE_URL: "https://veylotest.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock_test_only",
  };
  const stage = {
    VEYLO_STAGING_URL: "https://example.supabase.co",
    VEYLO_STAGING_PUBLISHABLE_KEY: "sb_publishable_isolated",
  };
  assert.equal(settings.verifyWorkspaceSession(local), false);
  for (const env of [
    stage,
    { ...stage, VERCEL_ENV: "preview" },
    { ...stage, VERCEL_ENV: "production" },
    { ...local, VERCEL_ENV: "preview" },
    { ...local, VITE_WORKSPACE_MFA: "enabled" },
    { ...local, VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_other" },
  ])
    assert.equal(settings.verifyWorkspaceSession(env), true);
});
test("invalid, stale or far-future saved activity cannot keep a session open", () => {
  const now = Date.UTC(2026, 11, 27);
  for (const value of [
    "-1",
    "NaN",
    "Infinity",
    "3e70",
    "nonsense",
    String(now - idleLimit),
    String(now + idleLimit),
  ])
    assert.equal(expired(value, now), true, value);
  assert.equal(expired(String(now - 5000), now), false);
  assert.equal(expired(String(now + 2000), now), false);
});
test("expiry clears only credentials belonging to this account, preserving other identities and drafts", () => {
  const key = "sb-local-auth-token";
  const area = (id) => {
    const map = new Map([
      [key, JSON.stringify({ user: { id } })],
      ["veylo.draft." + id, "unsynced"],
    ]);
    return {
      getItem: (k) => map.get(k) ?? null,
      removeItem: (k) => map.delete(k),
    };
  };
  const tab = area("A"),
    other = area("B");
  const locked = {
    getItem() {
      throw Error("unavailable");
    },
    removeItem() {
      throw Error("unavailable");
    },
  };
  forgetIdleAccount([locked, other, tab], key, "A");
  assert.equal(tab.getItem(key), null);
  assert.equal(tab.getItem("veylo.draft.A"), "unsynced");
  assert.ok(other.getItem(key));
});
