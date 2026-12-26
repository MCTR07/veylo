import { calendarRules } from "./CalendarAccess";
import { useEffect, useRef, useState } from "react";
import { db } from "./client";
import {
  calendarScope,
  eventPreview,
  publishEvent,
  type Calendar,
  type Outcome,
  type Preview,
} from "./calendarWrite";
import { overlaps } from "./premium";

type Receipt = { task: number; state: Outcome | "pending"; updated_at: string };
type Row = Record<string, any>;
type Props = {
  service: Calendar;
  space: string;
  items: Row[];
  ready: boolean;
  authorize: (scopes: string[]) => Promise<string>;
  busy: boolean;
  onBusy: (value: boolean) => void;
  clear: () => void;
};

const labels = {
  created: "Created. Editing or archiving the task leaves the event unchanged.",
  rejected:
    "The provider declined this request. Check permission and limits before retrying.",
  pending:
    "Reserved. Check your calendar for an existing event before taking further action.",
  unknown:
    "Delivery is uncertain. Check your calendar. Automatic retries are off.",
};

export default function CalendarPublish({
  service,
  space,
  items,
  ready,
  authorize,
  busy,
  onBusy,
  clear,
}: Props) {
  const [selection, select] = useState(0),
    [message, say] = useState("");
  const [allowed, allow] = useState(false);
  const [records, list] = useState<Receipt[] | null>(null);
  const [failed, fail] = useState(false),
    [refresh, reload] = useState(0);
  const active = useRef<AbortController | null>(null);
  const saving = useRef(false);
  const candidates = items
    .map(eventPreview)
    .filter((p): p is Preview => p !== null);
  const selected = candidates.find((p) => p.id === selection);
  const record = records?.find((r) => r.task === selection);
  const locked = !!record && record.state !== "rejected";
  const conflicts = selected
    ? items.filter((x) => x.id !== selected.id && overlaps(x, selected)).length
    : 0;
  const scope = calendarScope(service);
  useEffect(() => {
    const ctl = new AbortController();
    active.current = ctl;
    fail(false);
    list(null);
    async function load() {
      try {
        const policies = await calendarRules(ctl.signal);
        if (ctl.signal.aborted) return;
        const enabled = policies.some(
          (r) => r.service === service && r.enabled,
        );
        allow(enabled);
        if (!enabled) {
          list([]);
          return;
        }
        const { data, error } = await db!
          .rpc("veylo_calendar_status", {
            board_id: space || null,
            provider: service,
          })
          .abortSignal(ctl.signal);
        if (error || !Array.isArray(data)) throw Error();
        if (!ctl.signal.aborted) list(data);
      } catch {
        if (!ctl.signal.aborted) fail(true);
      }
    }
    void load();
    return () => ctl.abort();
  }, [space, service, refresh]);
  const when = (p: Preview) =>
    [p.start, p.end]
      .map((d) =>
        new Date(d).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      )
      .join(" – ") +
    " · " +
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  async function send() {
    const signal = active.current?.signal;
    if (
      !signal ||
      signal.aborted ||
      !allowed ||
      !selected ||
      locked ||
      !records ||
      busy ||
      saving.current ||
      !ready
    )
      return;
    saving.current = true;
    onBusy(true);
    say("Choose the account for the primary calendar.");
    let step = "auth";
    let check = false;
    try {
      const token = await authorize([scope]);
      if (!token?.trim() || signal.aborted) throw Error();
      if (
        !window.confirm(
          "Create one event on the primary " +
            service +
            " of the account you just chose?\n\n" +
            selected.title +
            "\n" +
            when(selected) +
            "\n\nNo notes or attendees. Workspace undo cannot remove this event.",
        )
      ) {
        say("Cancelled. No event request sent.");
        return;
      }
      signal.throwIfAborted();
      step = "reserve";
      check = true;
      const { data: key, error } = await db!
        .rpc("veylo_calendar_begin", {
          board_id: space || null,
          provider: service,
          task_id: selected.id,
          task_name: selected.title,
          task_day: selected.date,
          task_time: selected.time,
          duration: selected.minutes,
        })
        .abortSignal(signal);
      if (error || typeof key !== "string" || !key) throw Error();
      step = "provider";
      const status = await publishEvent(service, selected, key, token, signal);
      if (signal.aborted) return;
      const result = await db!
        .rpc("veylo_calendar_finish", { receipt: key, outcome: status })
        .abortSignal(signal);
      if (result.error) throw Error();
      say(
        status === "created"
          ? "Calendar event created."
          : status === "unknown"
            ? "No confirmation received. Check your calendar."
            : "Creation was refused.",
      );
    } catch {
      if (!signal.aborted)
        say(
          step === "auth"
            ? "Authorization failed. No event request sent."
            : step === "reserve"
              ? "No event request sent. Refresh this workspace and check the task, receipt and hourly limit."
              : "Check your calendar. The outcome could not be recorded.",
        );
    } finally {
      clear();
      saving.current = false;
      if (!signal.aborted) {
        onBusy(false);
        if (check) {
          list(null);
          reload((v) => v + 1);
        }
      }
    }
  }
  return (
    <section>
      <h2>Create a calendar event</h2>
      <p>
        Send one timed task to the primary {service} you choose. Only the title,
        start, end and an opaque request ID leave VEYLO. Separate permission
        required · {scope}.
      </p>
      {failed ? (
        <p role="alert">
          Calendar history is unavailable. Creation is paused.{" "}
          <button disabled={busy} onClick={() => reload((v) => v + 1)}>
            Retry history
          </button>
        </p>
      ) : !records ? (
        <p role="status">Checking calendar history…</p>
      ) : !allowed ? (
        <p>
          Event creation is paused by the owner.{" "}
          <button disabled={busy} onClick={() => reload((v) => v + 1)}>
            Check availability
          </button>
        </p>
      ) : !candidates.length ? (
        <p>
          Schedule a local task with a start time. Imported items, repeats,
          completed tasks and ambiguous clock times are excluded.
        </p>
      ) : (
        <>
          <label>
            Task for calendar
            <select
              value={selection}
              disabled={busy}
              onChange={(e) => {
                select(+e.target.value);
                say("");
              }}
            >
              <option value={0}>Select a timed task</option>
              {candidates.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.date} · {p.time} · {p.title}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <p>
                <strong>{selected.title}</strong>
                <br />
                {when(selected)} · {selected.minutes} min
              </p>
              {conflicts > 0 && (
                <p role="status">Overlapping planner items · {conflicts}</p>
              )}
              {record && (
                <p>
                  {labels[record.state]} ·{" "}
                  {new Date(record.updated_at).toLocaleString()}
                </p>
              )}
              {!locked && (
                <button disabled={busy || !ready} onClick={send}>
                  Authorize and review event
                </button>
              )}
              {locked && (
                <button disabled={busy} onClick={() => reload((v) => v + 1)}>
                  Refresh calendar history
                </button>
              )}
            </>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
