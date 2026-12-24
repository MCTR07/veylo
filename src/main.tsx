import { createRoot } from "react-dom/client";
import { useState, useEffect, lazy, Suspense } from "react";
import type { User } from "@supabase/supabase-js";
import { db, hasGoogle } from "./client";
import {
  ArrowRight,
  Eye,
  EyeOff,
  CalendarDays,
  Check,
  Layers,
} from "lucide-react";
import "./planner.css";
import "./auth.css";
import "./v4.css";
import "./personal.css";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
const Planner = lazy(() => import("./Planner"));
type Mode = "login" | "signup" | "forgot" | "reset";
const modes = {
  login: "Welcome back",
  signup: "Create your account",
  forgot: "Reset your password",
  reset: "Choose a new password",
};
function Auth() {
  const [googleEnabled, google] = useState(false);
  const [mode, setMode] = useState<Mode>("login"),
    [user, setUser] = useState<User | null>(null),
    [loading, load] = useState(!!db),
    [busy, wait] = useState(false);
  const [message, notify] = useState(""),
    [show, reveal] = useState(false),
    [remember, keep] = useState(localStorage.veyloRemember === "yes");
  const [email, setEmail] = useState(""),
    [password, pass] = useState("");
  function change(next: Mode) {
    pass("");
    reveal(false);
    notify("");
    setMode(next);
  }
  useEffect(() => {
    if (!db) return;
    hasGoogle()
      .then(google)
      .catch(() => google(false));
    const recovery =
      location.pathname === "/reset" ||
      new URLSearchParams(location.search).get("flow") === "reset" ||
      sessionStorage.veyloReset === "1";
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (
        event === "PASSWORD_RECOVERY" ||
        (recovery && session && event === "INITIAL_SESSION")
      ) {
        sessionStorage.veyloReset = "1";
        change("reset");
      }
      if (event === "SIGNED_OUT") {
        sessionStorage.removeItem("veyloReset");
        change("login");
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
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(google = false) {
    if (!db || busy) return;
    wait(true);
    notify("");
    try {
      if (mode !== "reset")
        localStorage.veyloRemember = remember ? "yes" : "no";
      const redirectTo = location.origin + "/";
      if (google) {
        const { error } = await db.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });
        if (error) throw error;
      } else if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await db.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectTo },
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
        });
        if (error) throw error;
        notify(
          "If an account exists, check your inbox. Open the link in this browser.",
        );
      } else {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        sessionStorage.removeItem("veyloReset");
        history.replaceState(null, "", "/");
        change("login");
      }
    } catch (err: any) {
      notify(err.message || "Unable to connect. Try again.");
    } finally {
      wait(false);
    }
  }
  if (loading) return <p role="status">Opening Veylo…</p>;
  if (user && mode !== "reset")
    return (
      <Suspense fallback={<p>Loading your planner…</p>}>
        <Planner
          key={user.id}
          owner={user.id}
          email={user.email || "Signed in"}
        />
      </Suspense>
    );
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
                  minLength={mode === "login" ? 1 : 8}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => pass(e.target.value)}
                  type={show ? "text" : "password"}
                  placeholder={
                    mode === "login"
                      ? "Enter password"
                      : "At least 8 characters"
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
          <a
            href="/policies.html"
            target="_blank"
            rel="noopener"
            style={{ color: "#315b52" }}
          >
            Privacy & terms
          </a>
          {!db && (
            <p role="status">
              Setup pending. Sign-in is disabled until the new Supabase project
              is connected.
            </p>
          )}
          {message && <p role="status">{message}</p>}
          <button className="continue" disabled={!db || busy}>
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
          {googleEnabled && ["login", "signup"].includes(mode) && (
            <button
              className="provider"
              type="button"
              disabled={!db || busy}
              onClick={() => submit(true)}
            >
              Continue with Google
            </button>
          )}
          {mode !== "reset" ? (
            <button
              type="button"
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
