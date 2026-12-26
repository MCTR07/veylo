import { useEffect, useState } from "react";
import { db } from "./client";
import type { Calendar } from "./calendarWrite";

type Rule = { service: Calendar; enabled: boolean; revision: number };
export async function calendarRules(signal: AbortSignal): Promise<Rule[]> {
  const { data, error } = await db!
    .rpc("veylo_calendar_rules")
    .abortSignal(signal);
  if (
    error ||
    !Array.isArray(data) ||
    data.length !== 2 ||
    new Set(data.map((x) => x?.service)).size !== 2 ||
    data.some(
      (x) =>
        !["Google Calendar", "Outlook Calendar"].includes(x?.service) ||
        typeof x.enabled !== "boolean" ||
        !Number.isInteger(x.revision),
    )
  )
    throw Error();
  return data;
}

export function CalendarAccess() {
  const [rules, set] = useState<Rule[] | null>();
  const [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [epoch, refresh] = useState(0);
  useEffect(() => {
    const ctl = new AbortController();
    set(undefined);
    calendarRules(ctl.signal)
      .then((rows) => {
        if (!ctl.signal.aborted) set(rows);
      })
      .catch(() => {
        if (!ctl.signal.aborted) set(null);
      });
    return () => ctl.abort();
  }, [epoch]);
  async function change(r: Rule) {
    if (
      busy ||
      !confirm(
        (r.enabled ? "Pause" : "Allow") +
          " new event requests for " +
          r.service +
          " across all accounts?",
      )
    )
      return;
    wait(true);
    say("");
    try {
      const { error } = await db!.rpc("veylo_manage_calendar", {
        provider: r.service,
        allow_create: !r.enabled,
        expected: r.revision,
      });
      if (error) throw Error();
      say("Calendar access updated and logged.");
    } catch {
      say(
        "Could not change access. Check your MFA status and the latest settings.",
      );
    } finally {
      wait(false);
      refresh((x) => x + 1);
    }
  }
  return (
    <section>
      <h2>Calendar access</h2>
      <p>
        These settings apply to new event requests across all accounts. Each
        event still requires the user's consent. Pausing leaves imports,
        existing grants and earlier requests unchanged.
      </p>
      {rules === undefined ? (
        <p>Checking calendar access…</p>
      ) : rules === null ? (
        <p>Calendar settings are unavailable.</p>
      ) : (
        rules.map((r) => (
          <div key={r.service} className="actions">
            <span>
              {r.service} · {r.enabled ? "Allowed" : "Paused"}
            </span>
            <button disabled={busy} onClick={() => change(r)}>
              {r.enabled ? "Pause" : "Allow"} {r.service} creation
            </button>
          </div>
        ))
      )}
      <button disabled={busy} onClick={() => refresh((x) => x + 1)}>
        Refresh calendar settings
      </button>
      <p role="status">{msg}</p>
    </section>
  );
}
