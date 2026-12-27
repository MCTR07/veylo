import TicketRules from "./TicketRules";
import { ticketAge, slaOptions } from "./ticketSla";
import { WorkSummary } from "./WorkflowTools";
import { Attachments } from "./Attachments";
import { RecordActions } from "./ModuleDetails";
import { Spaces } from "./Spaces";
import { useState } from "react";
import { catalog, metrics, sla } from "./modules";
import "./studio.css";
export default function Modules({
  b,
  edit,
  today,
  update,
  ready,
  space,
  switchSpace,
}: any) {
  const p = b.profile;
  const presets = [
    ...new Set([p.profession || "Other", ...(p.additionalRoles || [])]),
  ];
  const defaults = [
    ...new Set(
      presets.flatMap((x) => (Object.hasOwn(catalog, x) ? catalog[x] : [])),
    ),
  ];
  const chosen: string[] = p.modules ?? defaults;
  const [current, show] = useState(chosen[0] || ""),
    [name, rename] = useState("");
  const all = [
    ...new Set([
      ...Object.values(catalog).flat(),
      ...chosen,
      ...b.items.map((r: any) => r.module).filter(Boolean),
    ]),
  ];
  const tickets = current === "Service desk";
  const records = b.items.filter(
    (r: any) =>
      !r.archived && (tickets ? r.type === "Ticket" : r.module === current),
  );
  function save(list: string[] | undefined) {
    update((n: any) => {
      n.profile.modules = list;
    });
    if (!(list || defaults).includes(current))
      show((list || defaults)[0] || "");
  }
  function move(i: number, j: number) {
    const copy = chosen.slice();
    copy.splice(j, 0, ...copy.splice(i, 1));
    save(copy);
  }
  return (
    <article className="studio">
      <h1>My modules</h1>
      <p>
        Choose tools for your work or studies. Each record is a planner item.
        Hiding a module keeps its records in All work.
      </p>
      <Spaces {...{ b, ready, space, switchSpace }} />
      <details>
        <summary>Customize modules</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const x = name.trim();
            if (x && !chosen.includes(x)) {
              save([...chosen, x]);
              show(x);
              rename("");
            }
          }}
        >
          <label>
            New module
            <input
              maxLength={50}
              required
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <button type="submit">Add module</button>
        </form>
        <div className="actions">
          <button onClick={() => save(undefined)}>Use profile defaults</button>
          <select
            aria-label="Add a preset"
            value=""
            onChange={(e) => {
              const k = e.target.value;
              if (k) save([...new Set([...chosen, ...catalog[k]])]);
            }}
          >
            <option value="">Add a profession preset</option>
            {Object.keys(catalog).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {[...chosen, ...all.filter((x) => !chosen.includes(x))].map((x, i) => (
          <div className="actions" key={x}>
            <label className="choice">
              <input
                type="checkbox"
                checked={chosen.includes(x)}
                onChange={(e) =>
                  save(
                    e.target.checked
                      ? [...chosen, x]
                      : chosen.filter((v) => v !== x),
                  )
                }
              />
              {x}
            </label>
            {chosen.includes(x) && (
              <>
                <button
                  disabled={!i}
                  aria-label={"Move up " + x}
                  onClick={() => move(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  disabled={i === chosen.length - 1}
                  aria-label={"Move down " + x}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
              </>
            )}
          </div>
        ))}
      </details>
      <div className="actions">
        {chosen.map((x) => (
          <button key={x} aria-pressed={current === x} onClick={() => show(x)}>
            {x}
          </button>
        ))}
      </div>
      {current && (
        <section>
          <h2>{current}</h2>
          {current !== "Grades" && <p>{metrics(records, current)}</p>}
          <WorkSummary
            key={current}
            {...{ records, current, b, edit, update, today }}
          />
          {tickets && <TicketRules {...{ b, update }} />}
          <button
            onClick={() =>
              edit({
                title: "",
                type: tickets ? "Ticket" : "Task",
                owner: "Me",
                priority: 2,
                status: 0,
                group: "auto",
                module: current,
                date: today,
                space: tickets
                  ? "Work"
                  : catalog["IT student"].includes(current) &&
                      (!catalog.Freelancer.includes(current) ||
                        presets.includes("IT student") ||
                        presets.includes("Student"))
                    ? "College"
                    : catalog.Other.includes(current)
                      ? "Personal"
                      : "Work",
              })
            }
          >
            Add record
          </button>
          {records.map((r: any) => (
            <div className="actions" key={r.id}>
              <button onClick={() => edit(r)}>
                {r.reference || b.prefix + "-" + r.id} · {r.title}
              </button>
              <span>
                {r.date} {r.time}{" "}
                {tickets
                  ? sla(r, Date.now())
                  : ["To do", "In progress", "Review", "Done"][r.status]}
              </span>
              {tickets && r.createdAt && (
                <span>
                  {ticketAge(r, Date.now())} · Opened{" "}
                  {new Date(r.createdAt).toLocaleDateString()}
                </span>
              )}
              {tickets && r.sla && Number.isFinite(Date.parse(r.sla)) && (
                <span>
                  SLA due {new Date(r.sla).toLocaleString()}
                  {r.slaRule === "default"
                    ? " · Default"
                    : Object.hasOwn(slaOptions, r.slaRule)
                      ? " · " + slaOptions[r.slaRule]
                      : ""}
                </span>
              )}
              {r.amount && (
                <span>
                  {r.currency} {r.amount}
                </span>
              )}
              <RecordActions {...{ r, b, today, update, edit }} />
              {tickets && <Attachments {...{ r, space, update, ready }} />}
              {r.revisions?.length > 0 && (
                <details>
                  <summary>Ticket edits</summary>
                  {r.revisions.map((v: any, i: number) => (
                    <p key={i}>
                      {new Date(v.at).toLocaleString()} · {v.title} · {v.owner}{" "}
                      · {["To do", "In progress", "Review", "Done"][v.status]}
                      {v.sla && Number.isFinite(Date.parse(v.sla))
                        ? " · Previous SLA " + new Date(v.sla).toLocaleString()
                        : ""}
                    </p>
                  ))}
                </details>
              )}
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
