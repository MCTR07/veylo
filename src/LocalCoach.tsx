import { useState } from "react";
import { addSteps, breakdown, recommendPriority } from "./coach";
type Row = Record<string, any>;
export function Breakdown({
  rows,
  update,
}: {
  rows: Row[];
  update: (fn: (n: Row) => void) => void;
}) {
  const [id, choose] = useState(""),
    [text, write] = useState(""),
    [message, say] = useState("");
  const row = rows.find((x) => String(x.id) === id);
  return (
    <section>
      <h3>Break down a project</h3>
      <p>
        Choose an open task and edit the checklist. Suggestions use local
        templates based on its title.
      </p>
      <label>
        Project task
        <select
          value={id}
          onChange={(e) => {
            const key = e.target.value;
            choose(key);
            say("");
            write(
              key
                ? breakdown(rows.find((x) => String(x.id) === key)!.title).join(
                    "\n",
                  )
                : "",
            );
          }}
        >
          <option value="">Choose a task</option>
          {rows
            .filter((x) => !x.meeting)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.title} · #{x.id}
              </option>
            ))}
        </select>
      </label>
      {row && (
        <>
          <label>
            Subtasks, one per line
            <textarea
              rows={6}
              maxLength={5000}
              value={text}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            disabled={!text.trim()}
            onClick={() => {
              try {
                const next = addSteps(row.steps || [], text.split("\n"));
                const added = next.length - (row.steps?.length || 0);
                if (!added) {
                  say("All these steps are already present.");
                  return;
                }
                update((n) => {
                  const r = n.items.find((x: Row) => x.id === row.id);
                  r.steps = next;
                });
                say(added + " subtasks added. Open Agenda to see them.");
                choose("");
                write("");
              } catch (error) {
                say((error as Error).message);
              }
            }}
          >
            Add reviewed subtasks
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
export function PriorityReview({ pending, today, edit }: any) {
  const candidates = pending
    .map((r: Row) => ({ r, proposal: recommendPriority(r, today) }))
    .filter((x: Row) => x.proposal);
  return (
    <section>
      <h3>Suggested priorities</h3>
      <p>
        Overdue items suggest Critical. Work due today or tomorrow suggests
        High. No priority changes until you save.
      </p>
      {!candidates.length && <p>No changes suggested.</p>}
      {candidates.map(({ r, proposal }: Row) => (
        <div className="actions" key={r.id}>
          <span>
            {r.title} · {proposal.reason}
          </span>
          <button onClick={() => edit({ ...r, priority: proposal.priority })}>
            Review {["Critical", "High", "Medium"][proposal.priority]} priority
          </button>
        </div>
      ))}
    </section>
  );
}
