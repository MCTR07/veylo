import { useState, useEffect, type ReactNode } from "react";
import { db } from "./client";
const unavailable = "Could not verify your session. Please retry.";
// The session policy checks the account, MFA, expiry and revocations.
// A cached access token alone must never unlock a stored draft.
async function sessionState() {
  try {
    const { data, error, status } = await db!
      .rpc("veylo_devices")
      .abortSignal(AbortSignal.timeout(12000));
    if (error)
      return status === 0 || status >= 500 || status === 429
        ? "unreachable"
        : "denied";
    return Array.isArray(data) &&
      data.filter((x) => x?.current === true).length === 1
      ? "active"
      : "denied";
  } catch {
    return "unreachable";
  }
}
export default function StepUp({ children }: { children: ReactNode }) {
  const [verified, allow] = useState(false),
    [factor, select] = useState(""),
    [code, write] = useState(""),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  async function check() {
    say("");
    try {
      const { data, error } =
        await db!.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error) throw error;
      if (data.currentLevel === "aal2" || data.nextLevel === "aal1") {
        if ((await sessionState()) !== "active") throw Error();
        allow(true);
        return;
      }
      if (data.nextLevel !== "aal2") throw Error();
      const factors = await db!.auth.mfa.listFactors();
      const id = factors.data?.totp.find((f) => f.status === "verified")?.id;
      if (!id) throw Error();
      select(id);
    } catch {
      select("");
      say(unavailable);
    }
  }
  useEffect(() => {
    void check();
  }, []);
  useEffect(() => {
    if (!verified) return;
    let active = true,
      checking = false,
      pending = false;
    async function refresh() {
      if (!active || document.hidden) return;
      // A reconnect may follow a revocation after the in-flight check
      // took its snapshot. Collapse a burst into one trailing check.
      if (checking) {
        pending = true;
        return;
      }
      pending = false;
      checking = true;
      const state = await sessionState();
      checking = false;
      // Preserve edits on transient network loss after a verified workspace
      // has opened. A denial closes the workspace until explicit re-verification.
      if (!active) return;
      if (state === "denied") {
        active = false;
        allow(false);
        select("");
        write("");
        say(unavailable);
      } else if (pending) {
        void refresh();
      }
    }
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [verified]);
  if (verified) return children;
  return (
    <div className="shell">
      <article className="personal settings41">
        <h1>Verify sign-in</h1>
        {factor ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              say("");
              try {
                const { error } = await db!.auth.mfa.challengeAndVerify({
                  factorId: factor,
                  code,
                });
                if (error) throw error;
                await check();
              } catch {
                say("Verification failed. Try a fresh code.");
              } finally {
                wait(false);
                write("");
              }
            }}
          >
            <label>
              Authenticator code
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <button disabled={busy}>Verify sign-in</button>
          </form>
        ) : !error ? (
          <p role="status">Checking your session…</p>
        ) : (
          <button onClick={check}>Retry</button>
        )}
        {error && <p role="alert">{error}</p>}
        <button onClick={() => db!.auth.signOut({ scope: "local" })}>
          Sign out
        </button>
      </article>
    </div>
  );
}
