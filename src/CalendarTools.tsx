import { useState } from "react";
import { changeBlock, occurrences, overlaps, seriesUpdate } from "./premium";
import { shiftDay } from "./suggest";
type Item = Record<string, any>;
const layer = (r: Item) => r.calendar || r.space || "Personal";
export default function CalendarTools({
  b,
  anchor,
  edit,
  update,
  jump,
  change,
}: any) {
  const [view, choose] = useState("Week"),
    [hidden, hide] = useState<string[]>([]),
    [message, say] = useState("");
  const [title, write] = useState(""),
    [at, setTime] = useState("09:00"),
    [minutes, setMinutes] = useState(30),
    [frequency, setFrequency] = useState("Weekly"),
    [count, total] = useState(1);
  const active: Item[] = b.items.filter((r: Item) => !r.archived && r.date);
  const calendars = [...new Set(active.map(layer))];
  const visible = active.filter((r) => !hidden.includes(layer(r)));
  const dates = Array.from(
    { length: view === "Day" ? 1 : view === "Week" ? 7 : 30 },
    (_, i) => shiftDay(anchor, i),
  );
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  function move(id: number, fields: Item) {
    try {
      changeBlock(active, id, fields);
    } catch (err) {
      const msg = (err as Error).message;
      if (!msg.startsWith("Scheduling conflict")) {
        say(msg);
        return;
      }
      if (!confirm(msg)) return;
    }
    change(id, fields);
    say("Local calendar updated. External calendars are unchanged.");
  }
  function create() {
    if (!title.trim()) return;
    const series = crypto.randomUUID();
    const entries = occurrences(anchor, frequency, count).map((date, i) => ({
      id: b.counter + i,
      title: title.trim(),
      date,
      time: at,
      minutes,
      calendar: "Time blocks",
      meeting: true,
      group: b.groups[0].id,
      status: 0,
      priority: 2,
      type: "Task",
      owner: "Me",
      ...(count > 1 ? { series } : {}),
    }));
    try {
      for (const item of entries) changeBlock([item], item.id, { minutes });
      if (
        entries.some((item) => active.some((r) => overlaps(r, item))) &&
        !confirm("One or more blocks overlap existing work. Keep both?")
      )
        return;
      update((n: Item) => {
        for (const item of entries) n.items.push({ ...item, id: n.counter++ });
      });
      write("");
      say("Added " + entries.length + " blocks to your planner.");
    } catch (err) {
      say((err as Error).message);
    }
  }
  return (
    <details className="weekPlan">
      <summary>Day, week, year and time blocks</summary>
      <div className="studio">
        <div className="actions">
          {["Day", "Week", "Agenda", "Year"].map((x) => (
            <button key={x} aria-pressed={view === x} onClick={() => choose(x)}>
              {x}
            </button>
          ))}
        </div>
        <p>
          Starting {anchor} · {zone} · Work hours {b.profile.start || "09:00"}–
          {b.profile.end || "17:00"}. Changes stay in Veylo.
        </p>
        <details>
          <summary>Add a repeating time block</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <label>
              Block name
              <input
                required
                maxLength={160}
                value={title}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <div className="actions">
              <label>
                Starts
                <input
                  type="time"
                  required
                  value={at}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label>
                Minutes
                <input
                  type="number"
                  min={1}
                  max={1440}
                  required
                  value={minutes || ""}
                  onChange={(e) => setMinutes(+e.target.value)}
                />
              </label>
              <label>
                Frequency
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                >
                  {["Daily", "Weekly", "Monthly"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Occurrences
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={count || ""}
                  onChange={(e) => total(+e.target.value)}
                />
              </label>
            </div>
            <button type="submit">Add to calendar</button>
          </form>
        </details>
        <div className="actions">
          {calendars.map((x) => (
            <button
              key={x}
              aria-pressed={!hidden.includes(x)}
              onClick={() =>
                hide(
                  hidden.includes(x)
                    ? hidden.filter((s) => s !== x)
                    : [...hidden, x],
                )
              }
            >
              {x}
            </button>
          ))}
        </div>
        <p role="status">{message}</p>
        {view === "Year" ? (
          <div className="yearGrid">
            {Array.from({ length: 12 }, (_, i) => {
              const month =
                anchor.slice(0, 4) + "-" + String(i + 1).padStart(2, "0");
              return (
                <button
                  key={month}
                  onClick={() => {
                    jump(month + "-01");
                    choose("Week");
                  }}
                >
                  {new Date(month + "-01T12:00").toLocaleString(undefined, {
                    month: "long",
                  })}{" "}
                  · {visible.filter((r) => r.date.startsWith(month)).length}
                </button>
              );
            })}
          </div>
        ) : (
          dates.map((date) => {
            const list = visible
              .filter((r) => r.date === date)
              .sort((a, b) => (a.time || "z").localeCompare(b.time || "z"));
            if (!list.length && view === "Agenda") return null;
            return (
              <section
                key={date}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = +e.dataTransfer.getData(
                    "application/x-veylo-block",
                  );
                  if (id) move(id, { date });
                }}
              >
                <button onClick={() => jump(date)}>
                  {date} · {list.length} items
                </button>
                {list.map((r) => (
                  <details
                    key={r.id}
                    className="timeBlock"
                    style={{
                      borderInlineStartColor: b.groups.find(
                        (g: Item) => g.id === r.group,
                      )?.color,
                    }}
                    draggable={!r.locked}
                    onDragStart={(e) =>
                      e.dataTransfer.setData(
                        "application/x-veylo-block",
                        String(r.id),
                      )
                    }
                  >
                    <summary>
                      {r.time || "Any time"} · {r.title}{" "}
                      {r.minutes ? " · " + r.minutes + " min" : ""}
                      {active.some((x) => x.id !== r.id && overlaps(x, r))
                        ? " · Overlap"
                        : ""}
                    </summary>
                    {r.organizer && <p>Organizer · {r.organizer}</p>}
                    {r.meeting && /^https:\/\/[^\s]+$/i.test(r.notes || "") && (
                      <a href={r.notes} rel="noreferrer" target="_blank">
                        Open meeting link
                      </a>
                    )}
                    <div className="actions">
                      <label>
                        Move to
                        <input
                          disabled={!!r.locked}
                          type="date"
                          value={r.date}
                          onChange={(e) => {
                            if (e.target.value)
                              move(r.id, { date: e.target.value });
                          }}
                        />
                      </label>
                      <label>
                        Start
                        <input
                          disabled={!!r.locked}
                          type="time"
                          value={r.time || ""}
                          onChange={(e) => move(r.id, { time: e.target.value })}
                        />
                      </label>
                      <label>
                        Length in minutes
                        <input
                          type="number"
                          key={r.minutes}
                          disabled={!!r.locked}
                          min={1}
                          max={1440}
                          defaultValue={r.minutes || 30}
                          onBlur={(e) => {
                            if (+e.target.value !== +(r.minutes || 30)) {
                              move(r.id, { minutes: +e.target.value });
                              e.target.value = String(r.minutes || 30);
                            }
                          }}
                        />
                      </label>
                      <button onClick={() => edit(r)}>Edit details</button>
                      {r.series && (
                        <button
                          disabled={!!r.locked}
                          onClick={() => {
                            try {
                              const { changes, conflict } = seriesUpdate(
                                active,
                                r,
                              );
                              if (!changes.length) {
                                say("No later unlocked blocks to update.");
                                return;
                              }
                              if (
                                !confirm(
                                  (conflict
                                    ? "Some blocks will overlap. "
                                    : "") +
                                    "Apply the new start and length to " +
                                    changes.length +
                                    " later unlocked blocks?",
                                )
                              )
                                return;
                              const ids = new Set(changes.map((x) => x.id));
                              update((n: Item) => {
                                for (const x of n.items)
                                  if (ids.has(x.id)) {
                                    x.time = r.time;
                                    x.minutes = r.minutes;
                                  }
                              });
                              say(
                                "Updated " + changes.length + " future blocks.",
                              );
                            } catch (error) {
                              say((error as Error).message);
                            }
                          }}
                        >
                          Apply time to later blocks
                        </button>
                      )}
                    </div>
                  </details>
                ))}
              </section>
            );
          })
        )}
      </div>
    </details>
  );
}
