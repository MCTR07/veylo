// Project hostname is public. Never infer preview permissions from a VITE_ key.
const live = "https://bkspezbfoegzzmmlwqwk.supabase.co";
export function backend(env) {
  const production = env.VERCEL_ENV === "production";
  const synthetic =
    !env.VERCEL_ENV &&
    env.VITE_SUPABASE_URL === "https://veylotest.supabase.co";
  const stage = !production && !synthetic;
  const url = stage ? env.VEYLO_STAGING_URL : env.VITE_SUPABASE_URL;
  const key = stage
    ? env.VEYLO_STAGING_PUBLISHABLE_KEY
    : env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
    !key?.startsWith("sb_publishable_") ||
    (url === live) !== production
  )
    return null;
  return { url, key };
}

// New credential controls must ship with the matching access policies and MFA step.
export function stagingAuth(env) {
  const ready =
    !!backend(env) &&
    env.VERCEL_ENV !== "production" &&
    env.VITE_WORKSPACE_MFA === "enabled";
  return {
    passkeys: ready && env.VITE_PASSKEYS === "enabled",
    grants: ready && env.VITE_APP_GRANTS === "enabled",
  };
}

// Task changes use independent consent and remain unavailable in production.
export function taskWriteEnabled(env) {
  return (
    !!backend(env) &&
    env.VERCEL_ENV !== "production" &&
    env.VITE_TASK_WRITE === "enabled"
  );
}

export function taskSyncEnabled(env) {
  return (
    !!backend(env) &&
    env.VERCEL_ENV !== "production" &&
    env.VITE_WORKSPACE_MFA === "enabled" &&
    env.VITE_TASK_SYNC === "enabled"
  );
}

// Only the local, intercepted QA fixture can run the planner without a
// session RPC. A missing feature flag must never bypass the hosted check.
export function verifyWorkspaceSession(env) {
  return !(
    !env.VERCEL_ENV &&
    env.VITE_SUPABASE_URL === "https://veylotest.supabase.co" &&
    env.VITE_SUPABASE_PUBLISHABLE_KEY === "sb_publishable_mock_test_only" &&
    env.VITE_WORKSPACE_MFA !== "enabled"
  );
}
