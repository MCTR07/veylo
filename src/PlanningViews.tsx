import { priorityGrid, timeline } from "./premium";
type Item = Record<string, any>;
type Options = { rows: Item[]; today: string; edit: (item: Item) => void };
export function PriorityMatrix({ rows, today, edit }: Options) {
  const grid = priorityGrid(rows, today);
  return (
    <section aria-label="Priority matrix">
      <p>
        Critical and high priority work counts as important. Tasks due today or
        earlier count as urgent. Only open tasks in this range appear.
      </p>
      <div className="priorityGrid">
        {[
          "Important and urgent",
          "Important, due later",
          "Urgent, lower priority",
          "Lower priority, due later",
        ].map((title, i) => (
          <section className="dayblock toolkit" key={title}>
            <h2>{title}</h2>
            {grid[i].map((r) => (
              <button key={r.id} onClick={() => edit(r)}>
                {r.date} · {r.title}
              </button>
            ))}
            {!grid[i].length && <p>No open items here.</p>}
          </section>
        ))}
      </div>
    </section>
  );
}
export function Timeline({ rows, edit }: Omit<Options, "today">) {
  const sorted = timeline(rows);
  return (
    <section aria-label="Timeline" className="dayblock toolkit">
      <h2>Schedule</h2>
      {!sorted.length && <p>No work scheduled in this range.</p>}
      {sorted.map((r, i) => {
        const [h, m] = String(r.time || "")
          .split(":")
          .map(Number);
        const start = h * 60 + m,
          duration = Number(r.minutes) || 0;
        return (
          <div key={r.id} className="timelineRow">
            {sorted[i - 1]?.date !== r.date && <h3>{r.date}</h3>}
            <button onClick={() => edit(r)}>
              {r.time || "Anytime"} · {r.title}
              {duration > 0 ? " · " + duration + " min" : ""}
              {r.status === 3 ? " · Done" : ""}
            </button>
            {Number.isFinite(start) && (
              <div className="timeScale" aria-hidden="true">
                <div
                  style={{
                    marginLeft: start / 14.4 + "%",
                    width:
                      Math.max(1, Math.min(1440 - start, duration)) / 14.4 +
                      "%",
                  }}
                />
              </div>
            )}
            {start + duration > 1440 && (
              <small>Continues into the next day</small>
            )}
          </div>
        );
      })}
    </section>
  );
}
