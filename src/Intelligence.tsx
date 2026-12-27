import WorkingHours from "./WorkingHours";
import { availableWindows } from "./coach";
import { Breakdown, PriorityReview } from "./LocalCoach";
import Assistant from "./Assistant";
import { useState, useMemo } from "react";
import { capture, suggest, horizon, overdueCritical } from "./suggest";
import { validDay } from "./calendarDate";
import "./studio.css";

export default function Intelligence({
  b,
  today,
  edit,
  update,
  plan,
  control,
}: any) {
  const [day, setDay] = useState(today),
    [raw, write] = useState(""),
    [error, say] = useState(""),
    [rest, pause] = useState(5);
  const [period, range] = useState(1),
    [carry, include] = useState(false),
    [query, show] = useState("");
  const [skip, reject] = useState<number[]>([]);
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { minutes, capacity, work, focus, issue } = suggest(
    b.items,
    b.profile,
    day,
    new Date(),
    rest,
  );
  const pending = b.items.filter((r: any) => !r.archived && r.status !== 3);
  const late = pending.filter((r: any) => r.date && r.date < today);
  const slots = useMemo(
    () =>
      horizon(
        b.items.map((r: any) =>
          skip.includes(r.id) ? { ...r, locked: true } : r,
        ),
        b.profile,
        day,
        period,
        new Date(),
        rest,
        carry,
      ),
    [b, day, period, rest, carry, skip],
  );
  const free = availableWindows(b.items, b.profile, day, new Date(), rest);
  const proposed = slots.filter((s) => s.time);
  const critical =
    query === "critical" ? overdueCritical(pending, today, new Date()) : [];
  function ask() {
    const request = raw.trim().toLowerCase();
    say("");
    show("");
    if (/^break\b.*(steps|tasks|down|parts)/.test(request)) {
      show("breakdown");
      return;
    }
    if (/^(suggest|review|show).*priorit/.test(request)) {
      show("priorities");
      return;
    }
    if (/^(show |find )?.*(unfinished|overdue critical)/.test(request)) {
      show(request.includes("critical") ? "critical" : "open");
      return;
    }
    if (
      /^(plan my|reschedule|find free|summarize today|prepare my evening)/.test(
        request,
      )
    ) {
      range(request.includes("month") ? 30 : request.includes("week") ? 7 : 1);
      include(request.startsWith("reschedule"));
      reject([]);
      setDay(today);
      show(
        request.startsWith("find free")
          ? "free"
          : request.startsWith("prepare my evening")
            ? "evening"
            : "day",
      );
      return;
    }
    try {
      const draft = capture(raw, today);
      const untitledRequest =
        /^(add|create|schedule) (a )?task\b/.test(request) &&
        !!(draft.time || draft.deadline || draft.date !== today);
      if ((!draft.title && !untitledRequest) || !validDay(draft.date))
        throw Error();
      edit({ ...draft, type: "Task", group: "auto", owner: "Me", status: 0 });
    } catch {
      say("Include a title, a valid date and a time like 10 AM.");
    }
  }
  function apply() {
    const now = Date.now();
    if (proposed.some((s) => new Date(s.date + "T" + s.time).valueOf() < now)) {
      reject([...skip]);
      say("Time has moved on. Review the refreshed plan.");
      return;
    }
    update((n: any) => {
      for (const r of proposed) {
        const item = n.items.find((x: any) => x.id === r.id);
        if (item && !item.locked && !item.time) {
          item.time = r.time;
          item.date = r.date;
        }
      }
    });
    say(
      "Applied " +
        proposed.length +
        " time blocks. Use Undo in the toolbar to revert.",
    );
    reject([]);
  }
  return (
    <article className="studio">
      <h1>Veylo Intelligence</h1>
      <Assistant owner={control.elevated} />
      <section>
        <h2>Quick capture</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <label>
            Describe a task
            <input
              required
              maxLength={500}
              value={raw}
              onChange={(e) => write(e.target.value)}
              placeholder="Review proposal tomorrow at 10 AM for 45 minutes"
            />
          </label>
          <button type="submit">Review task</button>
        </form>
        <p>
          Try “Plan my week”, “Show unfinished tasks” or “Find overdue critical
          tickets”. You can also try “Break this project into smaller tasks”,
          “Suggest priorities” or “Find free time between meetings”.
        </p>
        {query === "breakdown" && <Breakdown rows={pending} update={update} />}
        {query === "priorities" && (
          <PriorityReview {...{ pending, today, edit }} />
        )}
        {query === "free" && (
          <div>
            <h3>Free time on {day}</h3>
            <p>
              Based on timed commitments in this workspace, including your
              selected breaks. The times below use {device}. Unscheduled work is
              excluded.
            </p>
            {!free.length && <p>No free working time on this date.</p>}
            {free.map((slot) => (
              <p key={slot.start}>
                {slot.start} – {slot.end} · {slot.minutes} min
              </p>
            ))}
          </div>
        )}
        {query === "evening" && (
          <div>
            <h3>Evening review</h3>
            <p>
              {
                b.items.filter(
                  (r: any) => !r.archived && r.date === today && r.status === 3,
                ).length
              }{" "}
              items on today’s list marked done ·{" "}
              {pending.filter((r: any) => r.date === today).length} still open ·{" "}
              {(b.sessions || [])
                .filter((r: any) => r.date === today)
                .reduce(
                  (sum: number, r: any) => sum + Number(r.minutes),
                  0,
                )}{" "}
              focus minutes.
            </p>
            {pending
              .filter((r: any) => r.date <= today && r.date)
              .map((r: any) => (
                <button key={r.id} onClick={() => edit(r)}>
                  Review {r.title}
                </button>
              ))}
          </div>
        )}
        {query === "day" && (
          <p>
            {pending.filter((r: any) => r.date === today).length} open today ·{" "}
            {late.length} overdue · {minutes} min of work on {day}.
          </p>
        )}
        {["critical", "open"].includes(query) && (
          <div className="actions">
            {query === "critical" && !critical.length && (
              <p>No overdue critical tickets.</p>
            )}
            {query === "open" && !pending.length && <p>No unfinished tasks.</p>}
            {(query === "open" ? pending : critical).map((r: any) => (
              <button key={r.id} onClick={() => edit(r)}>
                {r.date} · {r.title}
              </button>
            ))}
            <button onClick={() => show("")}>Close results</button>
          </div>
        )}
        <p role="status">{error}</p>
      </section>
      <section>
        <h2>Find time for your tasks</h2>
        <WorkingHours profile={b.profile} update={update} />
        <div className="actions">
          <label>
            Planning date
            <input
              type="date"
              value={day}
              onChange={(e) => {
                if (validDay(e.target.value)) setDay(e.target.value);
              }}
            />
          </label>
          <label>
            Plan ahead
            <select
              value={period}
              onChange={(e) => {
                range(+e.target.value);
                reject([]);
              }}
            >
              {[1, 7, 30].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "day" : "days"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Break between tasks
            <select value={rest} onChange={(e) => pause(+e.target.value)}>
              {[0, 5, 10, 15, 30].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="choice">
          <input
            type="checkbox"
            checked={carry}
            onChange={(e) => include(e.target.checked)}
          />
          Include unfinished work from earlier dates
        </label>
        <p>
          {day} · {minutes} min planned · {capacity} min working time.{" "}
          {minutes > capacity ? "Work exceeds your budget." : ""}
        </p>
        <p>
          Working days and hours use {b.profile.planningZone || device}.
          Suggested times and deadlines use this device’s time zone ({device}).
          Check the date before applying a shift across time zones. Timed items
          and meetings stay fixed. Tasks without estimates use 30 minutes.
        </p>
        {issue ? (
          <p role="alert">{issue}</p>
        ) : (
          !work && <p>Outside your working days.</p>
        )}
        {focus && (
          <p>
            Next 25-minute focus opportunity after today’s proposed tasks ·{" "}
            {focus}
          </p>
        )}
        {slots.map((r) => (
          <div key={r.id} className="actions">
            <strong>
              {r.date} · {r.time || r.reason}
            </strong>
            <span>{r.title}</span>
            <button
              onClick={() => {
                const current = b.items.find((x: any) => x.id === r.id);
                if (current)
                  edit(
                    r.time
                      ? { ...current, time: r.time, date: r.date }
                      : current,
                  );
              }}
            >
              Review
            </button>
            <button onClick={() => reject([...skip, r.id])}>Skip</button>
            <button
              onClick={() =>
                update(
                  (n: any) =>
                    (n.items.find((x: any) => x.id === r.id).locked = true),
                )
              }
            >
              Lock
            </button>
          </div>
        ))}
        {!slots.length && <p>No unscheduled tasks to place.</p>}
        {!!skip.length && (
          <button onClick={() => reject([])}>
            Restore skipped suggestions
          </button>
        )}
        {pending
          .filter((r: any) => r.locked)
          .map((r: any) => (
            <button
              key={r.id}
              onClick={() =>
                update(
                  (n: any) =>
                    (n.items.find((x: any) => x.id === r.id).locked = false),
                )
              }
            >
              Unlock {r.title}
            </button>
          ))}
        <div className="actions">
          <button disabled={!proposed.length} onClick={apply}>
            Apply suggested times
          </button>
          <button onClick={() => plan(day)}>Open planner</button>
        </div>
      </section>
      <section>
        <h2>Carry forward</h2>
        <p>
          {late.length} unfinished from earlier days. Review a new date before
          saving.
        </p>
        {late.map((r: any) => (
          <button
            key={r.id}
            disabled={r.locked || r.meeting}
            onClick={() => edit({ ...r, date: day, time: "" })}
          >
            {r.date} · {r.title}
          </button>
        ))}
      </section>
    </article>
  );
}
