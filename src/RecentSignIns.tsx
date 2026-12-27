import { useEffect, useState } from "react";
import { db } from "./client";

const descriptions = {
  current: "Current session",
  active: "Other active session",
  expired: "Session expired",
  ended: "Session ended",
  blocked: "Access blocked",
};
type Entry = {
  started: string;
  state: keyof typeof descriptions;
  mfa: boolean;
};

function History({ revision }: { revision: number }) {
  const [rows, show] = useState<Entry[] | null>();
  const [attempt, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    async function load() {
      show(undefined);
      try {
        const { data, error } = await db!
          .rpc("veylo_sign_ins")
          .abortSignal(controller.signal);
        if (
          error ||
          !Array.isArray(data) ||
          data.length > 20 ||
          !data.every(
            (r) =>
              r &&
              typeof r.started === "string" &&
              Number.isFinite(Date.parse(r.started)) &&
              typeof r.mfa === "boolean" &&
              typeof r.state === "string" &&
              Object.hasOwn(descriptions, r.state),
          )
        )
          throw Error();
        if (active) show(data);
      } catch {
        if (active) show(null);
      } finally {
        clearTimeout(timer);
      }
    }
    void load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, revision]);
  return (
    <>
      <p>
        Up to 20 sign-ins verified by Veylo in the last 30 days, newest first.
        Times use this device’s time zone. Failed attempts are excluded.
      </p>
      <button
        disabled={rows === undefined}
        onClick={() => refresh((n) => n + 1)}
      >
        {rows === null ? "Retry sign-in history" : "Refresh sign-in history"}
      </button>
      {rows === undefined ? (
        <p role="status">Loading sign-in history…</p>
      ) : rows === null ? (
        <p role="alert">Could not load sign-in history.</p>
      ) : !rows.length ? (
        <p role="status">No recent verified sign-ins.</p>
      ) : (
        <ol className="signIns" aria-label="Recent sign-ins">
          {rows.map((r, i) => (
            <li key={i}>
              <strong>{descriptions[r.state]}</strong>
              {" · "}
              <time dateTime={r.started}>
                {new Date(r.started).toLocaleString()}
              </time>
              {r.mfa && (
                <>
                  {" · "}
                  <span>MFA verified</span>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
export function RecentSignIns({ revision }: { revision: number }) {
  const [expanded, open] = useState(false);
  return (
    <details onToggle={(e) => open(e.currentTarget.open)}>
      <summary>Recent sign-ins</summary>
      {expanded && <History revision={revision} />}
    </details>
  );
}
