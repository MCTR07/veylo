import Challenge, { siteKey } from "./Challenge";
import { attempts, expired } from "./limits";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, lazy, Suspense } from "react";
import type { User } from "@supabase/supabase-js";
import {
  db,
  hasGoogle,
  loadClient,
  resumeAuth,
  configured,
  lockIdleAccount,
} from "./client";
import {
  ArrowRight,
  Eye,
  EyeOff,
  CalendarDays,
  Check,
  Layers,
} from "lucide-react";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
const loadGate = () => import("./StepUp");
const loadPlanner = () => import("./Planner");
const LazyGate = lazy(loadGate);
const LazyPlanner = lazy(loadPlanner);
let loadedGate: typeof import("./StepUp").default | undefined;
let loadedPlanner: typeof import("./Planner").default | undefined;
if (resumeAuth) {
  void loadPlanner()
    .then((m) => {
      loadedPlanner = m.default;
    })
    .catch(() => {});
  if (import.meta.env.VITE_CHECK_WORKSPACE_SESSION !== "fixture")
    void loadGate()
      .then((m) => {
        loadedGate = m.default;
      })
      .catch(() => {});
}
// Keep the same component types throughout one sign-in. Switching a lazy
// component to the resolved export on TOKEN_REFRESHED remounts the planner
// and can discard the current screen and edits. A new account gets a new key.
function SignedIn({ user }: { user: User }) {
  const [{ Planner, StepUp }] = useState(() => ({
    Planner: loadedPlanner ?? LazyPlanner,
    StepUp: loadedGate ?? LazyGate,
  }));
  const workspace = (
    <Planner owner={user.id} email={user.email || "Signed in"} />
  );
  return (
    <Suspense fallback={<p>Loading your planner…</p>}>
      {import.meta.env.VITE_CHECK_WORKSPACE_SESSION !== "fixture" ? (
        <StepUp>{workspace}</StepUp>
      ) : (
        workspace
      )}
    </Suspense>
  );
}
type Mode = "login" | "signup" | "forgot" | "reset";
const modes = {
  login: "Welcome back",
  signup: "Create your account",
  forgot: "Reset your password",
  reset: "Choose a new password",
};
function Auth() {
  const [proof, token] = useState(""),
    [nonce, advance] = useState(0);
  const [googleEnabled, google] = useState(false);
  const [mode, setMode] = useState<Mode>("login"),
    [user, setUser] = useState<User | null>(null),
    [loading, load] = useState(resumeAuth),
    [busy, wait] = useState(false);
  const [message, notify] = useState(""),
    [show, reveal] = useState(false),
    [remember, keep] = useState(localStorage.veyloRemember === "yes");
  const [locked, lock] = useState(false);
  const [email, setEmail] = useState(""),
    [password, pass] = useState("");
  const [accepted, accept] = useState(false);
  const beginAuth = useRef<() => void>(() => {});
  const needsTerms = mode === "login" || mode === "signup";
  const authBlocked = !configured || busy || (needsTerms && !accepted);
  function change(next: Mode) {
    accept(false);
    token("");
    advance((n) => n + 1);
    pass("");
    reveal(false);
    notify("");
    setMode(next);
  }
  useEffect(() => {
    if (user || loading || !configured) return;
    hasGoogle()
      .then(google)
      .catch(() => google(false));
  }, [user, loading]);
  useEffect(() => {
    if (!configured) return;
    const recovery =
      location.pathname === "/reset" ||
      new URLSearchParams(location.search).get("flow") === "reset" ||
      sessionStorage.veyloReset === "1";
    let disposed = false;
    let subscription: { unsubscribe: () => void } | undefined;
    function bootstrap() {
      void loadClient()
        .then((client) => {
          if (disposed || subscription) return;
          subscription = client.auth.onAuthStateChange((event, session) => {
            if (
              event === "PASSWORD_RECOVERY" ||
              (recovery && session && event === "INITIAL_SESSION")
            ) {
              sessionStorage.veyloReset = "1";
              change("reset");
            }
            if (event === "SIGNED_OUT") {
              sessionStorage.removeItem("veyloReset");
              sessionStorage.removeItem("veylo.terms.pending");
              sessionStorage.removeItem("veylo.terms.retry");
              change("login");
            }
            if (
              session &&
              event === "SIGNED_IN" &&
              (!localStorage.getItem("veylo.active." + session.user.id) ||
                expired(
                  localStorage.getItem("veylo.active." + session.user.id),
                  Date.now(),
                ))
            )
              localStorage.setItem(
                "veylo.active." + session.user.id,
                String(Date.now()),
              );
            if (
              session &&
              (event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
              sessionStorage.getItem("veylo.terms.pending") === "2026-12"
            ) {
              sessionStorage.removeItem("veylo.terms.pending");
              setTimeout(async () => {
                const { error } = await db!.rpc("veylo_terms", {
                  policy_version: "2026-12",
                });
                if (error)
                  sessionStorage.setItem("veylo.terms.retry", session.user.id);
              }, 0);
            }
            setUser(session?.user || null);
            load(false);
            if (
              event === "INITIAL_SESSION" &&
              !session &&
              (recovery || location.search.includes("error="))
            )
              notify(
                "This link is invalid or expired. Request a fresh link in this browser.",
              );
          }).data.subscription;
        })
        .catch(() => {
          load(false);
          notify("Sign-in unavailable. Check your connection and retry.");
        });
    }
    beginAuth.current = bootstrap;
    if (resumeAuth) bootstrap();
    window.addEventListener("focusin", bootstrap, { once: true });
    window.addEventListener("pointerdown", bootstrap, { once: true });
    return () => {
      disposed = true;
      subscription?.unsubscribe();
      window.removeEventListener("focusin", bootstrap);
      window.removeEventListener("pointerdown", bootstrap);
    };
  }, []);
  useEffect(() => {
    if (!user || locked) return;
    const key = "veylo.active." + user.id;
    const initial = localStorage.getItem(key);
    let last = initial === null ? Date.now() : Number(initial);
    let ended = false;
    const activity = (event?: Event) => {
      if (ended) return;
      const now = Date.now();
      const saved = localStorage.getItem(key);
      if (saved !== null && !expired(saved, now))
        last = Math.max(last, Number(saved));
      if (expired(String(last), now) || expired(saved, now)) {
        ended = true;
        event?.stopImmediatePropagation();
        if (event?.cancelable) event.preventDefault();
        // Remove private UI immediately even without a working network.
        // The expired marker also keeps a stale refresh from being resumed.
        lock(true);
        lockIdleAccount(user.id);
        return;
      }
      if (
        event &&
        ["keydown", "pointerdown"].includes(event.type) &&
        now - last > 30000
      ) {
        last = now;
        localStorage.setItem(key, String(now));
      }
    };
    if (initial === null) localStorage.setItem(key, String(last));
    activity();
    const id = setInterval(activity, 60000);
    const events = [
      "pointerdown",
      "keydown",
      "focus",
      "pageshow",
      "visibilitychange",
    ];
    events.forEach((k) => window.addEventListener(k, activity, true));
    return () => {
      clearInterval(id);
      events.forEach((k) => window.removeEventListener(k, activity, true));
    };
  }, [user?.id, locked]);
  const passkeys =
    import.meta.env.VITE_PASSKEYS === "enabled" &&
    window.isSecureContext &&
    !!window.PublicKeyCredential;
  async function submit(google = false, passkey = false) {
    if (passkey && (!passkeys || mode !== "login" || (siteKey && !proof)))
      return;
    if (authBlocked) return;
    if (!db) {
      try {
        beginAuth.current();
        await loadClient();
      } catch {
        notify("Sign-in unavailable. Reload to retry.");
        return;
      }
      if (!db) return;
    }
    if (!google && mode !== "reset") {
      const now = Date.now(),
        k = "veylo.attempts." + mode;
      const recent = attempts(localStorage.getItem(k), now);
      if (recent.length >= 5) {
        notify(
          "Please wait " +
            Math.ceil((recent[0] + 900000 - now) / 60000) +
            " minutes before trying again.",
        );
        return;
      }
      localStorage.setItem(k, JSON.stringify([...recent, now]));
    }
    wait(true);
    notify("");
    try {
      if (mode !== "reset")
        localStorage.veyloRemember = remember ? "yes" : "no";
      const redirectTo = location.origin + "/";
      sessionStorage.removeItem("veylo.terms.pending");
      if (needsTerms && accepted)
        sessionStorage.setItem("veylo.terms.pending", "2026-12");
      if (passkey) {
        const { data, error } = await db.auth.signInWithPasskey({
          options: {
            captchaToken: proof || undefined,
            signal: AbortSignal.timeout(90000),
          },
        });
        if (error || !data?.session) throw error || Error();
        localStorage.removeItem("veylo.attempts.login");
        pass("");
      } else if (google) {
        const { error } = await db.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });
        if (error) throw error;
      } else if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: { captchaToken: proof || undefined },
        });
        if (error) throw error;
        localStorage.removeItem("veylo.attempts.login");
        pass("");
      } else if (mode === "signup") {
        const { data, error } = await db.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirectTo,
            captchaToken: proof || undefined,
          },
        });
        if (error) throw error;
        if (!data.session) {
          change("login");
          notify(
            "Check your email. Open the verification link in this browser, then sign in.",
          );
        }
      } else if (mode === "forgot") {
        const { error } = await db.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: redirectTo + "?flow=reset",
          captchaToken: proof || undefined,
        });
        if (error) throw error;
        notify(
          "If an account exists, check your inbox. Open the link in this browser.",
        );
      } else {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        sessionStorage.removeItem("veyloReset");
        const result = await db.auth.signOut({ scope: "global" });
        history.replaceState(null, "", "/");
        if (result.error) {
          notify("Password updated. Sign out of other devices in Profile.");
          return;
        }
        change("login");
      }
    } catch (err: any) {
      sessionStorage.removeItem("veylo.terms.pending");
      notify(
        err?.status === 429
          ? "Too many attempts. Please wait before retrying."
          : passkey
            ? "Passkey sign-in was cancelled or failed. Try again or use your password."
            : mode === "login"
              ? "Sign-in failed. Check your details and email confirmation."
              : "Could not complete this request. Check the details and try again.",
      );
    } finally {
      token("");
      advance((n) => n + 1);
      wait(false);
    }
  }
  if (locked)
    return (
      <main className="shell">
        <article className="personal">
          <h1>Session expired</h1>
          <p>
            Your workspace was closed after inactivity. Sign in again to
            continue.
          </p>
          <button className="primary" onClick={() => location.replace("/")}>
            Return to sign in
          </button>
        </article>
      </main>
    );
  if (loading) return <p role="status">Opening Veylo…</p>;
  if (user && mode !== "reset") return <SignedIn key={user.id} user={user} />;
  return (
    <main className="auth">
      <section className="splash">
        <div className="brand">
          <img src="/favicon.svg" width="40" alt="" />
          Veylo
        </div>
        <svg className="print" viewBox="0 0 400 380" aria-hidden="true">
          <rect width="400" height="380" fill="#efe6d5" />
          <path fill="#9dbeb7" d="M26 26H374V354H26Z" />
          <path fill="#e73213" d="M26 244H374V354H26Z" />
          <circle cx="119" cy="116" r="34" />
          <path
            d="M26 225H374M177 226L295 354M255 226L374 292"
            stroke="#16191f"
            opacity=".55"
          />
          <path
            d="M177 226L198 249M255 226L288 244"
            stroke="#191c22"
            strokeWidth="5"
          />
          {[177, 255].map((x) => (
            <g key={x} fill="#191c22">
              <circle cx={x} cy="198" r="4" />
              <rect x={x - 3} y="203" width="6" height="24" rx="3" />
            </g>
          ))}
        </svg>
        <h1>One day at a time.</h1>
      </section>
      <section className="entry">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <img src="/favicon.svg" alt="Veylo" width="42" />
          <h2>{modes[mode]}</h2>
          {mode !== "reset" && (
            <label>
              Email address
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>
          )}
          {mode !== "forgot" && (
            <label>
              {mode === "reset" ? "New password" : "Password"}
              <span className="secret">
                <input
                  required
                  maxLength={256}
                  minLength={mode === "login" ? 1 : 12}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => pass(e.target.value)}
                  type={show ? "text" : "password"}
                  placeholder={
                    mode === "login"
                      ? "Enter password"
                      : "At least 12 characters"
                  }
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => reveal(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
          )}
          {mode === "login" && (
            <div className="extras">
              <label>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => keep(e.target.checked)}
                />{" "}
                Remember me
              </label>
              <button type="button" onClick={() => change("forgot")}>
                Forgot password?
              </button>
            </div>
          )}
          {needsTerms ? (
            <div className="termsGate">
              <label>
                <input
                  type="checkbox"
                  required
                  checked={accepted}
                  disabled={busy}
                  onChange={(e) => accept(e.currentTarget.checked)}
                />
                I agree to the Terms and Conditions
              </label>
              <a
                href="/policies.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                Read terms and privacy policy
              </a>
            </div>
          ) : (
            <a href="/policies.html" target="_blank" rel="noopener noreferrer">
              Privacy &amp; terms
            </a>
          )}
          {!configured && (
            <p role="status">
              Sign-in is disabled until a compatible database is configured for
              this environment.
            </p>
          )}
          {message && <p role="status">{message}</p>}
          {siteKey && mode !== "reset" && (
            <Challenge key={mode + nonce} token={token} />
          )}
          <button
            className="continue"
            disabled={authBlocked || !!(siteKey && mode !== "reset" && !proof)}
          >
            {busy
              ? "Working…"
              : {
                  login: "Sign in",
                  signup: "Create account",
                  forgot: "Send reset link",
                  reset: "Update password",
                }[mode]}{" "}
            <ArrowRight />
          </button>
          {passkeys && mode === "login" && (
            <button
              className="provider"
              type="button"
              disabled={authBlocked || !!(siteKey && !proof)}
              onClick={() => submit(false, true)}
            >
              Sign in with a passkey
            </button>
          )}
          {googleEnabled && ["login", "signup"].includes(mode) && (
            <button
              className="provider"
              type="button"
              disabled={authBlocked}
              onClick={() => submit(true)}
            >
              Continue with Google
            </button>
          )}
          {mode !== "reset" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => change(mode === "login" ? "signup" : "login")}
            >
              {mode === "login"
                ? "New to Veylo? Create an account"
                : "Back to sign in"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => db?.auth.signOut({ scope: "local" })}
            >
              Cancel and sign out
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Auth />);
