import { Preferences } from "./Reminders";
import { noticesDue, stats, inkFor } from "./premium";
import { activityStreak } from "./modules";
import { useState } from "react";
import { localDay } from "./exchange";
import "./studio.css";
export default function Insights({
  b,
  today,
  edit,
  update,
  control,
  plan,
}: any) {
  const [period, set] = useState(7),
    [month, choose] = useState(today.slice(0, 7));
  const list = b.items.filter((r: any) => !r.archived);
  const start = new Date(today + "T12:00");
  start.setDate(start.getDate() - period + 1);
  if (period === 0) start.setDate(1);
  const inRange = (r: any) => r.date >= localDay(start) && r.date <= today;
  const range = list.filter(inRange),
    done = range.filter((r: any) => r.status === 3).length;
  const sessions = (b.sessions || []).filter(inRange);
  const notices = [
    ...control.announcements.map((a: any) => ({ id: a.id, title: a.body })),
    ...noticesDue(b, new Date()),
  ];
  const { estimated, actual, within, measured } = stats(range, sessions);
  const streak = activityStreak(
    list
      .filter((r: any) => r.completedAt && r.status === 3)
      .map((r: any) => localDay(new Date(r.completedAt))),
    today,
  );
  const seen: string[] = b.seen || [];
  const visible = notices.filter((n) => !(b.snooze?.[n.id] > Date.now()));
  const days = Array.from(
    { length: new Date(+month.slice(0, 4), +month.slice(5), 0).getDate() },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
  );
  return (
    <article className="studio">
      <h1>Insights</h1>
      <section>
        <h2>Work scheduled through today</h2>
        <div className="actions">
          {[1, 7, 30, 0].map((n) => (
            <button key={n} aria-pressed={period === n} onClick={() => set(n)}>
              {n === 1 ? "Today" : n === 0 ? "This month" : n + " days"}
            </button>
          ))}
        </div>
        {range.length ? (
          <>
            <p>
              {done} of {range.length} complete ·{" "}
              {Math.round((done / range.length) * 100)}%
            </p>
            <progress
              aria-label="Completed tasks"
              value={done}
              max={range.length}
            />
            <p>
              {
                range.filter((r: any) => r.type === "Ticket" && r.status === 3)
                  .length
              }{" "}
              resolved tickets ·{" "}
              {
                range.filter((r: any) => r.date < today && r.status !== 3)
                  .length
              }{" "}
              overdue
            </p>
            {b.groups.map((g: any) => {
              const group = range.filter((r: any) => r.group === g.id);
              return group.length ? (
                <p key={g.id}>
                  {g.name} · {group.length} items ·{" "}
                  {group.reduce(
                    (s: number, r: any) => s + (+r.minutes || 0),
                    0,
                  )}{" "}
                  min estimated · {stats(group, sessions).actual} focus min
                </p>
              ) : null;
            })}
          </>
        ) : (
          <p>No tasks scheduled for this period.</p>
        )}
        {range.length > 0 && (
          <p>
            {estimated} min estimated · {actual} linked focus minutes logged ·{" "}
            {streak} day completion streak through today
          </p>
        )}
        {measured > 0 && (
          <p>
            Resolved within SLA · {within} of {measured} tickets with completion
            timestamps
          </p>
        )}
        <p>
          Focus · {sessions.reduce((s: number, r: any) => s + r.minutes, 0)}{" "}
          minutes across {sessions.length} sessions
        </p>
      </section>
      <section>
        <h2>Overdue work over time</h2>
        <p>
          Each point uses the last workspace edit on that day. Unrecorded days
          are omitted. Counts include open work scheduled before that day.
        </p>
        {!b.observations?.length && <p>No observations yet.</p>}
        {(b.observations || []).slice(-14).map((row: any) => (
          <div key={row.date}>
            <span>
              {row.date} · {row.overdue} overdue · {row.complete} of{" "}
              {row.scheduled} completed
            </span>
            <progress
              aria-label={"Overdue tasks on " + row.date}
              value={row.overdue}
              max={Math.max(1, row.scheduled)}
            />
          </div>
        ))}
      </section>
      <section>
        <h2>Notification center</h2>
        <details>
          <summary>Notification history</summary>
          <p>
            Up to 100 recent read, unread and snooze actions. Message text is
            not copied here.
          </p>
          {!b.noticeHistory?.length && <p>No actions yet.</p>}
          {(b.noticeHistory || []).map((row: any, i: number) => (
            <p key={i}>
              {new Date(row.at).toLocaleString()} · {row.action} ·{" "}
              {/^\d+@/.test(row.id)
                ? "Task #" + row.id.split("@")[0]
                : "Announcement"}
            </p>
          ))}
          {b.noticeHistory?.length > 0 && (
            <button
              onClick={() => {
                if (
                  confirm(
                    "Clear notification action history for this workspace?",
                  )
                )
                  update((n: any) => (n.noticeHistory = []));
              }}
            >
              Clear history
            </button>
          )}
        </details>
        <Preferences {...{ b, update }} />
        <p>
          Due tasks, overdue work and current announcements. Snoozed items
          return after an hour while Veylo is open.
        </p>
        {visible.length ? (
          <button
            onClick={() =>
              update(
                (n: any) =>
                  (n.seen = Array.from(
                    new Set([...seen, ...visible.map((a) => a.id)]),
                  ).slice(-1000)),
              )
            }
          >
            Mark all as read
          </button>
        ) : (
          <p>Nothing due.</p>
        )}
        {visible.map((a) => (
          <div key={a.id} className="actions">
            <span>
              {seen.includes(a.id) ? "Read" : "New"} · {a.title}
            </span>
            {a.r && <button onClick={() => edit(a.r)}>Review</button>}
            <button
              onClick={() =>
                update(
                  (n: any) =>
                    (n.seen = seen.includes(a.id)
                      ? seen.filter((x) => x !== a.id)
                      : [...seen, a.id]),
                )
              }
            >
              {seen.includes(a.id) ? "Mark unread" : "Mark read"}
            </button>
            <button
              onClick={() =>
                update(
                  (n: any) =>
                    (n.snooze = { ...n.snooze, [a.id]: Date.now() + 3600000 }),
                )
              }
            >
              Snooze
            </button>
          </div>
        ))}
      </section>
      <section>
        <h2>Month overview</h2>
        <label>
          Month
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (/^\d{4}-\d\d$/.test(e.target.value)) choose(e.target.value);
            }}
          />
        </label>
        <div className="monthGrid">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <strong key={d}>{d}</strong>
          ))}
          {days.map((d, i) => {
            const count = list.filter((r: any) => r.date === d).length;
            return (
              <button
                key={d}
                aria-label={d + " · " + count + " tasks"}
                style={{
                  gridColumnStart: i
                    ? undefined
                    : ((new Date(d + "T12:00").getDay() + 6) % 7) + 1,
                }}
                aria-current={d === today ? "date" : undefined}
                onClick={() => plan(d)}
              >
                {i + 1}
                {!!count && <small>{count}</small>}
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h2>Appearance</h2>
        <label>
          Palette
          <select
            value={b.appearance || ""}
            onChange={(e) =>
              update((n: any) => (n.appearance = e.target.value))
            }
          >
            <option value="">Original theme</option>
            {["Cream", "Charcoal", "Seafoam", "AMOLED", "Contrast"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={!!b.calm}
            onChange={(e) => update((n: any) => (n.calm = e.target.checked))}
          />
          Reduce motion
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={!!b.compact}
            onChange={(e) => update((n: any) => (n.compact = e.target.checked))}
          />
          Compact Home
        </label>
        <label>
          Accent color
          <input
            type="color"
            value={b.accent || "#9dbeb7"}
            onChange={(e) => update((n: any) => (n.accent = e.target.value))}
          />
        </label>
        <p
          style={{
            background: b.accent || "#9dbeb7",
            color: inkFor(b.accent || "#9dbeb7"),
            padding: 12,
          }}
        >
          Accent preview · Text contrast adjusts automatically
        </p>
        <label>
          Text size · {b.fontSize || 14} px
          <input
            type="range"
            min={14}
            max={22}
            value={b.fontSize || 14}
            onChange={(e) => update((n: any) => (n.fontSize = +e.target.value))}
          />
        </label>
        <label>
          Desktop sidebar · {b.sidebarWidth || 231} px
          <input
            type="range"
            min={215}
            max={340}
            step={1}
            value={b.sidebarWidth || 231}
            onChange={(e) =>
              update((n: any) => (n.sidebarWidth = +e.target.value))
            }
          />
        </label>
        <button
          onClick={() =>
            update((n: any) => {
              delete n.accent;
              delete n.fontSize;
              delete n.sidebarWidth;
              n.appearance = "";
              n.calm = false;
              n.compact = false;
            })
          }
        >
          Restore original appearance
        </button>
      </section>
    </article>
  );
}
