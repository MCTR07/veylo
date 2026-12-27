import TaskSync from "./TaskSync";
import { useEffect, useRef, useState } from "react";
import { db } from "./client";
import { showChange, type TaskChoice } from "./taskRefresh";
import { storedSize } from "./restore";
import { recordTransitions } from "./modules";
import { recordInsights } from "./premium";
import { SourceInfo } from "./SourceInfo";
import TaskPublish from "./TaskPublish";
import CalendarPublish from "./CalendarPublish";
import { callback, publicId } from "./teamSettings";
import {
  pull,
  services,
  isGoogle,
  selectable,
  readScopes,
  type Collection,
  type Service,
} from "./providers";
import { download, RestorePanel } from "./RestorePanel";
import {
  acceptRows,
  archiveSource,
  reviewRows,
  csv,
  ics,
  readCSV,
  type Draft,
} from "./exchange";
import "./studio.css";
const googleId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
function calendarFile(text: string): Promise<Draft[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./ical.worker.ts", import.meta.url), {
      type: "module",
    });
    const done = () => {
      worker.terminate();
      clearTimeout(timer);
    };
    const timer = setTimeout(() => {
      done();
      reject(Error());
    }, 6000);
    worker.onerror = () => {
      done();
      reject(Error());
    };
    worker.onmessage = ({ data }) => {
      done();
      if (data.error) reject(Error());
      else resolve(data.rows);
    };
    worker.postMessage(text);
  });
}
export default function Connections({
  b,
  today,
  update,
  nav,
  teams,
  replace,
  enabled,
  space,
}: any) {
  const [service, choose] = useState<Service>("Outlook Calendar"),
    [rows, preview] = useState<Draft[]>([]),
    [picked, pick] = useState<number[]>([]),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const [many, selectMany] = useState(false);
  const [writing, setWriting] = useState(false);
  const [selection, chooseLists] = useState<string[]>([]);
  const [catalog, showLists] = useState<{
    items: Collection[];
    read: (ids: string[]) => void;
  }>();
  const scopes = readScopes(service, many);
  const [source, from] = useState("File");
  const [since, setSince] = useState("");
  const [decisions, decide] = useState(new Map<string, TaskChoice>());
  const { changes, taskChanges } = reviewRows(rows, b.items);
  const missingDecision = picked.some((i) =>
    taskChanges
      .get(rows[i]?.sourceKey || "")
      ?.some((delta) => delta.conflict && !decisions.has(delta.key)),
  );
  const [ready, setReady] = useState(false),
    [last, stamp] = useState("");
  const client = useRef<any>(null),
    abort = useRef(new AbortController());
  const google = isGoogle(service),
    id = google ? googleId : b.profile.teamsId || publicId;
  const calendar = service.endsWith("Calendar");
  const days = b.importDays?.[service] ?? 30;
  const [issue, setIssue] = useState(false);
  const saved = b.syncHistory?.find((h: any) => h.source === service);
  const active = b.items.filter((r: any) => !r.archived);
  const imported = active.filter((r: any) =>
    r.sourceKey?.startsWith(service + ":"),
  ).length;
  function reset() {
    decide(new Map());
    setSince("");
    setIssue(false);
    showLists(undefined);
    chooseLists([]);

    abort.current.abort();
    abort.current = new AbortController();
    preview([]);
    pick([]);
    stamp("");
    say("");
    wait(false);
    void client.current?.clearCache?.().catch(() => {});
  }
  useEffect(() => {
    let alive = true;
    abort.current = new AbortController();
    setReady(false);
    client.current = null;
    if (id && google) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.onload = () => {
        if (alive) setReady(true);
      };
      script.onerror = () => say("Google authorization could not load.");
      document.head.append(script);
      return () => {
        alive = false;
        script.remove();
        abort.current.abort();
      };
    }
    if (id)
      import("@azure/msal-browser")
        .then(async ({ PublicClientApplication }) => {
          const app = new PublicClientApplication({
            auth: {
              clientId: id,
              authority: "https://login.microsoftonline.com/organizations",
              redirectUri: callback,
            },
            cache: { cacheLocation: "memoryStorage" },
          });
          await app.initialize();
          if (alive) {
            client.current = app;
            setReady(true);
          }
        })
        .catch(() => say("Check your Microsoft registration."));
    return () => {
      alive = false;
      abort.current.abort();
      void client.current?.clearCache?.().catch(() => {});
    };
  }, [google, id]);
  function stage(list: Draft[], origin = "File") {
    const result = reviewRows(list, b.items);
    from(origin);
    decide(new Map());
    preview(result.list);
    pick([]);
    say(
      result.list.length -
        result.changes.size +
        " new · " +
        result.changes.size +
        " updates · " +
        (list.length - result.list.length) +
        " skipped" +
        (result.ambiguous.size
          ? " · Conflicting source IDs were skipped. Compare the linked entries or read one list at a time."
          : ""),
    );
  }
  async function authorize(scopes: string[]): Promise<string> {
    return google
      ? await new Promise<string>((resolve, reject) =>
          (window as any).google.accounts.oauth2
            .initTokenClient({
              client_id: id,
              scope: scopes
                .map((s) => "https://www.googleapis.com/auth/" + s)
                .join(" "),
              include_granted_scopes: false,
              callback: (r: any) =>
                r.access_token ? resolve(r.access_token) : reject(),
              error_callback: reject,
            })
            .requestAccessToken(),
        )
      : (
          await client.current.loginPopup({
            scopes: scopes.map((s) => "https://graph.microsoft.com/" + s),
            prompt: "select_account",
          })
        ).accessToken;
  }
  async function connect() {
    const signal = abort.current.signal;
    setIssue(false);
    wait(true);
    say("");
    preview([]);
    pick([]);
    try {
      const token = await authorize(scopes);
      if (!token?.trim()) throw Error();
      const published = new Set<string>();
      if (import.meta.env.VITE_CALENDAR_WRITE === "enabled" && calendar) {
        const { data, error } = await db!
          .rpc("veylo_calendar_status", {
            board_id: space || null,
            provider: service,
          })
          .abortSignal(signal);
        if (error || !Array.isArray(data))
          throw Error("Calendar history unavailable. Retry before importing.");
        for (const row of data) if (row.marker) published.add(row.marker);
      }
      if (signal.aborted) return;
      const select = (items: Collection[]) =>
        new Promise<string[]>((resolve, reject) => {
          if (signal.aborted) return reject();
          const cancel = () => reject();
          signal.addEventListener("abort", cancel, { once: true });
          chooseLists([]);
          showLists({
            items,
            read: (ids) => {
              signal.removeEventListener("abort", cancel);
              showLists(undefined);
              resolve(ids);
            },
          });
        });
      const list = await pull(
        service,
        token,
        signal,
        today,
        many ? select : undefined,
        {
          published,
          days,
          changedSince: service === "Google Tasks" ? since : undefined,
        },
      );
      if (!signal.aborted) {
        stage(list, service);
        stamp(new Date().toLocaleString());
      }
    } catch (error) {
      if (!signal.aborted) setIssue(true);
      if (!signal.aborted)
        say(
          error instanceof Error &&
            /^(Rate limited|Authorization expired|Narrow the selection|Too many pages|Check time zone|Calendar history)/.test(
              error.message,
            )
            ? error.message
            : "Import unavailable. Check popup access, consent and account permissions, then retry.",
        );
    } finally {
      if (!signal.aborted) wait(false);
    }
  }
  return (
    <article className="studio">
      <h1>Integrations</h1>
      <section>
        <h2>Bring work into your planner</h2>
        <p>
          Read-only import · Review additions and changes before saving them.
          Items without a date use today. This one-time read needs authorization
          each time.
        </p>
        <label>
          Service
          <select
            value={service}
            disabled={busy || writing}
            onChange={(e) => {
              reset();
              selectMany(false);
              choose(e.target.value as Service);
            }}
          >
            {Object.keys(services).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <SourceInfo
          service={service}
          last={saved?.at}
          health={
            !id
              ? "Setup required"
              : issue
                ? "Last read failed · reconnect to retry"
                : busy
                  ? "Reading…"
                  : last
                    ? "Last read · " + last
                    : ready
                      ? "Ready for authorization"
                      : "Waiting for authorization service"
          }
        />
        {service === "Google Tasks" && (
          <label>
            Changed since (UTC)
            <input
              type="date"
              max={today}
              value={since}
              disabled={busy || writing}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (event.currentTarget.validity.valid) {
                  reset();
                  setSince(value);
                }
              }}
            />
            <small>
              Leave blank for a full read. Selected lists include reported
              deletions and completion changes for linked tasks.
            </small>
          </label>
        )}
        {calendar && (
          <label>
            Import window
            <select
              value={days}
              disabled={!enabled || busy || writing}
              onChange={(e) => {
                const amount = +e.target.value;
                reset();
                update((n: any) => {
                  n.importDays = { ...n.importDays, [service]: amount };
                });
              }}
            >
              {[7, 14, 30, 60, 90].map((d) => (
                <option key={d} value={d}>
                  Next {d} days
                </option>
              ))}
            </select>
          </label>
        )}
        {selectable[service] && (
          <label className="choice">
            <input
              type="checkbox"
              disabled={busy || writing}
              checked={many}
              onChange={(e) => {
                reset();
                selectMany(e.target.checked);
              }}
            />
            Choose {service.endsWith("Calendar") ? "calendars" : "task lists"}{" "}
            before reading items
          </label>
        )}
        {catalog && (
          <fieldset>
            <legend>Select up to 20 sources for this import</legend>
            {catalog.items.map((x) => (
              <label key={x.id} className="choice">
                <input
                  type="checkbox"
                  checked={selection.includes(x.id)}
                  disabled={selection.length >= 20 && !selection.includes(x.id)}
                  onChange={(e) =>
                    chooseLists(
                      e.target.checked
                        ? [...selection, x.id]
                        : selection.filter((id) => id !== x.id),
                    )
                  }
                />
                {x.name}
                {x.primary ? " · Primary" : ""}
              </label>
            ))}
            <button
              disabled={!selection.length}
              onClick={() => catalog.read(selection)}
            >
              Read selected sources
            </button>
            <button onClick={reset}>Cancel import</button>
          </fieldset>
        )}
        <p>Requested permission · {scopes.join(", ")}</p>
        <div className="actions">
          {id ? (
            <button disabled={!ready || busy || writing} onClick={connect}>
              {busy
                ? "Reading…"
                : last
                  ? "Refresh import"
                  : "Connect and review"}
            </button>
          ) : google ? (
            <span>Google Workspace authorization is not configured.</span>
          ) : (
            <button onClick={() => nav("Profile")}>
              Set up Microsoft in Profile
            </button>
          )}
          <button disabled={writing} onClick={reset}>
            Clear session
          </button>
          {imported > 0 && (
            <button
              disabled={!enabled || busy || writing}
              onClick={() => {
                if (
                  !confirm(
                    "Archive " +
                      imported +
                      " active " +
                      service +
                      " imports in this workspace, including any local changes? The external records stay unchanged.",
                  )
                )
                  return;
                reset();
                update((n: any) => archiveSource(n, service));
                say("Moved imports to Archive. You can restore them there.");
              }}
            >
              Archive imports ({imported})
            </button>
          )}
          {teams && (
            <button onClick={() => nav("Microsoft Teams")}>Open Teams</button>
          )}
        </div>
        <p>
          Clearing the session discards the preview. Saved items stay in your
          workspace unless you archive them. To disconnect, clear this session
          and remove authorization through the provider.{" "}
          <a
            href={
              google
                ? "https://myaccount.google.com/connections"
                : "https://myapplications.microsoft.com/"
            }
            target="_blank"
            rel="noreferrer"
          >
            Manage {google ? "Google" : "Microsoft"} permissions
          </a>
          .
        </p>
      </section>
      {import.meta.env.VITE_CALENDAR_WRITE === "enabled" &&
        id &&
        (service === "Google Calendar" || service === "Outlook Calendar") && (
          <CalendarPublish
            key={service + id}
            service={service}
            space={space}
            items={active}
            ready={ready && enabled}
            authorize={authorize}
            busy={busy || writing}
            onBusy={setWriting}
            clear={() => {
              void client.current?.clearCache?.().catch(() => {});
            }}
          />
        )}
      {import.meta.env.VITE_TASK_SYNC === "enabled" &&
        (service === "Google Tasks" ||
          service === "Microsoft To Do" ||
          service === "Planner") && (
          <TaskSync
            key={service + space}
            {...{ service, space, today, stage }}
            ready={enabled}
            setBusy={setWriting}
            busy={busy || writing}
            pending={!!rows.length || !!catalog}
            clear={reset}
          />
        )}
      {import.meta.env.VITE_TASK_WRITE === "enabled" &&
        id &&
        (service === "Google Tasks" ||
          ((service === "Microsoft To Do" || service === "Planner") &&
            id === publicId)) && (
          <TaskPublish
            key={service + id}
            service={service}
            today={today}
            items={b.items}
            ready={ready && enabled}
            busy={busy || writing || !!rows.length || !!catalog}
            onBusy={setWriting}
            authorize={authorize}
            update={update}
            clear={() => {
              void client.current?.clearCache?.().catch(() => {});
            }}
          />
        )}
      <section>
        <h2>Files</h2>
        <p>
          Export active tasks or save a private JSON backup. New items go into
          your first category. For matching external IDs, choose which changes
          to apply.
        </p>
        <div className="actions">
          <button onClick={() => window.print()}>Print or save PDF</button>
          <button onClick={() => download("veylo.csv", csv(active))}>
            Export CSV
          </button>
          <button
            onClick={() =>
              download(
                "veylo.ics",
                ics(active, b.prefix.replace(/[^a-z0-9]/gi, "")),
              )
            }
          >
            Export ICS
          </button>
          <button onClick={() => download("veylo.json", JSON.stringify(b))}>
            Backup JSON
          </button>
        </div>
        <label>
          Import CSV, JSON or ICS
          <input
            type="file"
            disabled={busy || writing}
            accept=".csv,.json,.ics"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.target.value = "";
              reset();
              const signal = abort.current.signal;
              wait(true);
              try {
                if (f.size > 2000000) throw Error();
                const raw = await f.text();
                const batch = /\.ics$/i.test(f.name)
                  ? await calendarFile(raw)
                  : /\.csv$/i.test(f.name)
                    ? readCSV(raw, today)
                    : JSON.parse(raw)
                        .items.filter((r: any) => !r.archived)
                        .map((r: any) => ({
                          title: String(r.title || ""),
                          date: r.date || today,
                          time: String(r.time || ""),
                          notes: String(r.notes || ""),
                          type: r.type === "Ticket" ? "Ticket" : "Task",
                          priority: [0, 1, 2, 3].includes(r.priority)
                            ? r.priority
                            : 2,
                          status: [0, 1, 2, 3].includes(r.status)
                            ? r.status
                            : 0,
                        }));
                if (!signal.aborted) stage(batch);
              } catch {
                if (!signal.aborted)
                  say(
                    "Check file format and size (2 MB maximum). Use Title and ISO dates in CSV, valid calendar events and supported recurrence rules in ICS.",
                  );
              } finally {
                if (!signal.aborted) wait(false);
              }
            }}
          />
        </label>
      </section>
      <p>
        Calendar files support up to 1,000 occurrences. Open-ended series cover
        the first year. Times are shown in your device zone.
      </p>
      <RestorePanel {...{ b, replace, enabled }} />
      <details>
        <summary>Recent imports</summary>
        {!b.syncHistory?.length ? (
          <p>No imports recorded yet.</p>
        ) : (
          b.syncHistory.map((h: any, i: number) => (
            <p key={i}>
              {new Date(h.at).toLocaleString()} · {h.source} · {h.added} added ·{" "}
              {h.changed} changed
            </p>
          ))
        )}
      </details>
      <section className="exportSheet">
        <h2>{b.name}</h2>
        {active.map((r: any) => (
          <p key={r.id}>
            {r.date} {r.time} · {r.title} ·{" "}
            {["To do", "In progress", "Review", "Done"][r.status]}
          </p>
        ))}
      </section>
      <p role="status">{message}</p>
      {!!rows.length && (
        <section>
          <h2>Review import</h2>
          <div className="actions">
            <button onClick={() => pick(rows.map((_, i) => i))}>
              Select all
            </button>
            <button onClick={() => pick([])}>Clear selection</button>
          </div>
          {rows.map((r, i) => (
            <div key={i}>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={picked.includes(i)}
                  onChange={(e) =>
                    pick(
                      e.target.checked
                        ? [...picked, i]
                        : picked.filter((x) => x !== i),
                    )
                  }
                />
                <span>
                  {changes.has(r.sourceKey || "") && (
                    <strong>
                      {r.cancelled
                        ? r.sourceTask
                          ? "Archive removed task"
                          : "Archive cancelled event"
                        : r.sourceTask
                          ? taskChanges.get(r.sourceKey!)?.length === 0
                            ? "Update source history only"
                            : "Review linked task"
                          : "Replace imported details"}{" "}
                      · {changes.get(r.sourceKey!)?.title}{" "}
                      {changes.get(r.sourceKey!)?.date}{" "}
                      {changes.get(r.sourceKey!)?.time}
                      <br />
                    </strong>
                  )}
                  {r.title} · {r.date} {r.time} {r.organizer} {r.calendar}
                  {r.deadline && <> · Deadline {r.deadline}</>}
                  <br />
                  {r.notes}
                </span>
              </label>
              {taskChanges.get(r.sourceKey || "")?.map((delta) => (
                <div className="sourceChange" key={delta.key}>
                  <b>{delta.field}</b> · {showChange(delta.field, delta.before)}{" "}
                  → {showChange(delta.field, delta.after)}
                  {delta.conflict && (
                    <label>
                      Resolve {delta.field} for {r.title}
                      <select
                        value={decisions.get(delta.key) || ""}
                        disabled={!picked.includes(i)}
                        onChange={(e) => {
                          const choice = e.target.value;
                          decide((old) => {
                            const next = new Map(old);
                            if (choice === "local" || choice === "provider")
                              next.set(delta.key, choice);
                            else next.delete(delta.key);
                            return next;
                          });
                        }}
                      >
                        <option value="">Choose which value to keep</option>
                        <option value="local">Keep my edit</option>
                        <option value="provider">Use provider value</option>
                      </select>
                    </label>
                  )}
                </div>
              ))}
            </div>
          ))}
          {missingDecision && (
            <p role="status">
              Review conflicting fields on the selected tasks.
            </p>
          )}
          <button
            disabled={
              !picked.length || missingDecision || busy || writing || !enabled
            }
            onClick={() => {
              const list = rows.filter((_, i) => picked.includes(i));
              if (
                list.some((r) => changes.has(r.sourceKey || "")) &&
                !confirm(
                  "Apply the selected changes? Removed tasks and cancelled events move to Archive. Imported calendar fields will replace local edits. No change will be sent to your provider.",
                )
              )
                return;
              const copy = structuredClone(b);
              try {
                acceptRows(copy, list, source, decisions);
                recordTransitions(b.items, copy.items, Date.now(), copy);
                recordInsights(b, copy, new Date());
                if (storedSize(copy) > 2_000_000) {
                  say("Workspace too large. Select fewer items.");
                  return;
                }
              } catch {
                say("The import changed. Review your selections again.");
                return;
              }
              update((n: any) => acceptRows(n, list, source, decisions));
              decide(new Map());
              preview([]);
              pick([]);
              say("Added to your planner. Check cloud status above.");
            }}
          >
            Import selected ({picked.length})
          </button>
        </section>
      )}
    </article>
  );
}
