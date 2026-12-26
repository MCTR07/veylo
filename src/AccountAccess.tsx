import { useState, useEffect } from "react";
import { db } from "./client";
type Device = {
  id: string;
  started: string;
  current: boolean;
  mfa: boolean;
  recognized?: boolean;
};
function needsReview(d: Device) {
  return !d.current && d.recognized === false;
}
export function SessionAlert({ open }: { open: () => void }) {
  const [count, set] = useState(0);
  useEffect(() => {
    if (import.meta.env.VITE_WORKSPACE_MFA !== "enabled") return;
    let active = true,
      latest = 0;
    async function check() {
      const current = ++latest;
      const { data, error } = await db!.rpc("veylo_devices");
      if (active && current === latest)
        set(
          !error && Array.isArray(data) ? data.filter(needsReview).length : 0,
        );
    }
    void check();
    const timer = setInterval(check, 120000);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  if (!count) return null;
  return (
    <section className="ownerNotice" aria-label="Sign-in alert">
      <p role="status">
        {count} other active {count === 1 ? "session needs" : "sessions need"}{" "}
        review. Check the start time if you did not sign in elsewhere.
      </p>
      <button onClick={open}>Review sign-ins</button>
    </section>
  );
}
export default function AccountAccess() {
  const [devices, show] = useState<Device[]>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const [email, address] = useState(""),
    [password, secret] = useState("");
  async function load() {
    const { data, error } = await db!.rpc("veylo_devices");
    show(!error && Array.isArray(data) ? data : undefined);
  }
  useEffect(() => {
    void load();
  }, []);
  async function run(
    job: () => PromiseLike<{ error: unknown }>,
    success: string,
  ) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const { error } = await job();
      if (error) throw error;
      say(success);
      await load();
    } catch {
      say("The change failed. Verify your sign-in and try again.");
    } finally {
      secret("");
      wait(false);
    }
  }
  return (
    <section>
      <h2>Sign-in and sessions</h2>
      <details>
        <summary>Update email or password</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (
              confirm("Request an email change? Check both inboxes to confirm.")
            )
              void run(
                () => db!.auth.updateUser({ email: email.trim() }),
                "Check your email to confirm the change.",
              );
          }}
        >
          <label>
            New email
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => address(e.target.value)}
            />
          </label>
          <button disabled={busy} type="submit">
            Request email change
          </button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm("Change your password?"))
              void run(
                () => db!.auth.updateUser({ password }),
                "Password updated. Sign out other sessions if needed.",
              );
          }}
        >
          <label>
            New password
            <input
              required
              minLength={12}
              maxLength={256}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => secret(e.target.value)}
            />
          </label>
          <button disabled={busy} type="submit">
            Update password
          </button>
        </form>
      </details>
      {devices ? (
        <>
          <p>
            Sessions with Veylo access. Blocking one stops its next cloud
            request. It does not erase offline data or sign out of other apps.
          </p>
          {devices.map((d) => (
            <div className="actions" key={d.id}>
              <span>
                {d.current ? "This session" : "Other session"} ·{" "}
                {new Date(d.started).toLocaleString()} {d.mfa ? "· MFA" : ""}
              </span>
              {needsReview(d) && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Recognize this session for up to 90 days on this sign-in only?",
                      )
                    )
                      void run(
                        () =>
                          db!.rpc("veylo_recognize_session", { target: d.id }),
                        "Session recognized on this sign-in.",
                      );
                  }}
                >
                  I recognize this session
                </button>
              )}
              {!d.current && d.recognized && (
                <small>Recognized on this sign-in</small>
              )}
              {!d.current && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Block this session from future Veylo cloud access?",
                      )
                    )
                      void run(
                        () => db!.rpc("veylo_revoke_device", { target: d.id }),
                        "Session blocked.",
                      );
                  }}
                >
                  Block access
                </button>
              )}
            </div>
          ))}
        </>
      ) : (
        <p>
          Session details require the security service and any enrolled
          authenticator.
        </p>
      )}
      <div className="actions">
        <button disabled={busy} onClick={load}>
          Check sessions
        </button>
        <button
          disabled={busy}
          onClick={() => {
            if (confirm("Sign out of Veylo everywhere, including here?"))
              void run(
                () => db!.auth.signOut({ scope: "global" }),
                "Signed out.",
              );
          }}
        >
          Sign out everywhere
        </button>
      </div>
      <p role="status">{msg}</p>
    </section>
  );
}
