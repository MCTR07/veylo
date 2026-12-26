import { useEffect, useRef, useState } from "react";
import { db } from "./client";
import { taskDraft } from "./providers";
import type { Draft } from "./exchange";
import type { TaskService } from "./taskWrite";

type Props = {
  service: TaskService;
  space: string;
  today: string;
  ready: boolean;
  busy: boolean;
  pending: boolean;
  setBusy: (v: boolean) => void;
  stage: (tasks: Draft[], service: string) => void;
  clear: () => void;
};
type Link = {
  connected: boolean;
  frequency?: number;
  checkedAt?: string;
  expiresAt?: string;
};
function authorize(
  popup: Window,
  link: string,
  google: boolean,
  signal: AbortSignal,
) {
  const url = new URL(link),
    state = url.searchParams.get("state");
  const path = google
    ? "/google-task-callback.html"
    : "/microsoft-task-callback.html";
  if (
    !state ||
    !/^[\w-]{43}$/.test(state) ||
    url.origin !==
      (google
        ? "https://accounts.google.com"
        : "https://login.microsoftonline.com") ||
    url.searchParams.get("redirect_uri") !== location.origin + path
  )
    throw Error();
  signal.throwIfAborted();
  return new Promise<{ state: string; code: string }>((resolve, reject) => {
    const events = new BroadcastChannel("veylo-tasks-" + state);
    const timeout = window.setTimeout(cancel, 10 * 60_000);
    function close() {
      clearTimeout(timeout);
      events.close();
      signal.removeEventListener("abort", cancel);
      try {
        popup.close();
      } catch {}
    }
    function cancel() {
      close();
      reject(Error());
    }
    events.onmessage = (e) => {
      if (e.data?.state !== state || e.data?.callback !== path) return;
      if (!e.data.code) return cancel();
      close();
      resolve({ state, code: e.data.code });
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      popup.opener = null;
      popup.location.href = url.href;
    } catch {
      cancel();
    }
  });
}
export default function TaskSync({
  service,
  space,
  today,
  ready,
  busy,
  pending,
  setBusy,
  stage,
  clear,
}: Props) {
  const [link, setLink] = useState<Link | null>(null);
  const [message, say] = useState("");
  const [paused, pause] = useState(false);
  const [current, set] = useState("");
  const active = useRef<AbortController | null>(null);
  const google = service === "Google Tasks";
  async function request(
    action: string,
    signal: AbortSignal,
    payload: Record<string, unknown> = {},
  ) {
    const { data, error } = await db!.auth.getSession();
    if (error || !data.session) throw Error();
    const result = await fetch("/api/task-sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + data.session.access_token,
      },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
      body: JSON.stringify({
        service,
        space: space || null,
        action,
        ...payload,
      }),
    });
    if (!result.ok) throw Error();
    return result.json();
  }
  async function run(action: string, payload: Record<string, unknown> = {}) {
    if (active.current || (action !== "status" && (busy || !ready))) return;
    const ctl = new AbortController();
    const { signal } = ctl;
    active.current = ctl;
    let popup: Window | null = null;
    set(action);
    say("");
    if (action !== "status") setBusy(true);
    try {
      if (action === "start") {
        if (!("BroadcastChannel" in window)) throw Error();
        popup = window.open(
          "about:blank",
          "_blank",
          "popup,width=500,height=680",
        );
        if (!popup) throw Error();
      }
      let data = await request(action, signal, payload);
      if (popup) {
        const reply = await authorize(popup, data.url, google, signal);
        data = await request("finish", signal, reply);
      }
      signal.throwIfAborted();
      const { connected, frequency, checkedAt, expiresAt } = data;
      if (typeof connected !== "boolean") throw Error();
      setLink({ connected, frequency, checkedAt, expiresAt });
      pause(false);
      if (action === "remove") {
        clear();
        say(
          data.revoked
            ? "Access removed and Google revocation confirmed."
            : "Access removed from Veylo. Review permissions at the provider.",
        );
      }
      if (action === "read" || action === "automatic") {
        if (!Array.isArray(data.tasks)) throw Error();
        stage(
          data.tasks.map((t: Record<string, unknown>) =>
            taskDraft(service, t, today),
          ),
          service,
        );
        say("Check finished. Review the import before saving changes.");
      }
    } catch {
      if (!signal.aborted) {
        pause(true);
        if (action === "status") setLink(null);
        say(
          "Task check unavailable. Verify access and settings or wait a minute before retrying. Scheduled checks are paused here.",
        );
      }
    } finally {
      try {
        popup?.close();
      } catch {}
      if (active.current === ctl) {
        active.current = null;
        set("");
        if (action !== "status") setBusy(false);
      }
    }
  }
  useEffect(() => {
    void run("status");
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, []);
  useEffect(() => {
    if (
      !link?.connected ||
      !link.frequency ||
      paused ||
      !ready ||
      busy ||
      current ||
      pending
    )
      return;
    const due =
      (link.checkedAt ? Date.parse(link.checkedAt) : Date.now()) +
      link.frequency * 60000;
    const timer = setTimeout(
      () => void run("automatic"),
      Math.max(2000, due - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [link, paused, ready, busy, current, pending, today]);
  const locked = !!current || busy || !ready;
  return (
    <section>
      <h2>Scheduled task checks</h2>
      <p>
        {google
          ? "Default Google Tasks list"
          : service === "Planner"
            ? "Assigned Planner tasks"
            : "Up to 20 Microsoft To Do lists"}{" "}
        · Read-only. Server access expires after 30 days. Checks run only while
        this service is open in Integrations. You choose what to import.
      </p>
      {link?.connected ? (
        <>
          <p>
            Connected · {service}.{" "}
            {link.checkedAt
              ? "Last attempt " + new Date(link.checkedAt).toLocaleString()
              : "No checks yet."}{" "}
            {link.expiresAt
              ? "Reconnect by " + new Date(link.expiresAt).toLocaleDateString()
              : ""}
          </p>
          <label>
            Check frequency
            <select
              disabled={locked}
              value={link.frequency ?? 0}
              onChange={(e) =>
                void run("schedule", { frequency: +e.target.value })
              }
            >
              {[0, 15, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n ? "Every " + n + " minutes" : "Manual only"}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button
              disabled={locked || pending}
              onClick={() => void run("read")}
            >
              Check linked tasks
            </button>
            <button
              disabled={locked}
              onClick={() => {
                if (
                  confirm(
                    "Remove server access and discard this preview? Saved imports will stay in Veylo.",
                  )
                )
                  void run("remove", { revoke: false });
              }}
            >
              Disconnect task checks
            </button>
            {google && (
              <button
                disabled={locked}
                onClick={() => {
                  if (
                    confirm(
                      "Remove server access and revoke Google consent? This can affect other services in the same Google project.",
                    )
                  )
                    void run("remove", { revoke: true });
                }}
              >
                Disconnect and revoke Google access
              </button>
            )}
          </div>
          {pending && (
            <p>Apply or clear the current preview to resume checks.</p>
          )}
        </>
      ) : (
        link && (
          <button
            disabled={locked || pending}
            onClick={() => void run("start")}
          >
            Authorize read-only task checks
          </button>
        )
      )}
      {current === "start" && (
        <button
          onClick={() => {
            active.current?.abort();
            pause(true);
            say(
              "Connection cancelled. Check access status if approval was already sent.",
            );
          }}
        >
          Cancel authorization
        </button>
      )}
      {paused && (
        <button disabled={locked} onClick={() => void run("status")}>
          Recheck access
        </button>
      )}
      <p role="status">
        {current
          ? current === "start"
            ? "Waiting for permission…"
            : "Checking task access…"
          : message}
      </p>
    </section>
  );
}
