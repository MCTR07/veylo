import { WorkflowActions } from "./WorkflowTools";
import { useState } from "react";
import {
  activityStreak,
  attendanceNeeded,
  invoiceBalance,
  moduleFields,
} from "./modules";
type Item = Record<string, any>;
export function ModuleFields({ v, b, patch }: any) {
  const money = [
    "Invoices",
    "Payments",
    "Expenses",
    "Revenue",
    "Budgets",
  ].includes(v.module);
  const options = Object.hasOwn(moduleFields, v.module)
    ? moduleFields[v.module]
    : [];
  const [comment, write] = useState("");
  if (
    !money &&
    !options.length &&
    !["Grades", "Attendance"].includes(v.module) &&
    v.type !== "Ticket"
  )
    return null;
  return (
    <>
      {options
        .filter(
          (label) =>
            v.module !== "Approvals" || !["Decision", "Reason"].includes(label),
        )
        .map((label) => (
          <label key={label}>
            {label}
            <input
              maxLength={500}
              value={v.details?.[label] || ""}
              onChange={(e) =>
                patch("details", { ...v.details, [label]: e.target.value })
              }
            />
          </label>
        ))}
      {money && (
        <label>
          Currency code
          <input
            maxLength={3}
            required
            pattern="[A-Z]{3}"
            placeholder="INR"
            value={v.currency || ""}
            onChange={(e) => patch("currency", e.target.value.toUpperCase())}
          />
        </label>
      )}
      {v.module === "Invoices" && (
        <>
          <label>
            Bill to
            <input
              required
              maxLength={160}
              value={v.client || ""}
              onChange={(e) => patch("client", e.target.value)}
            />
          </label>
          <label>
            Bill from
            <input
              required
              maxLength={160}
              value={v.issuer || ""}
              onChange={(e) => patch("issuer", e.target.value)}
            />
          </label>
        </>
      )}
      {v.module === "Payments" && (
        <label>
          Apply to invoice
          <select
            value={v.invoiceId || ""}
            onChange={(e) => patch("invoiceId", Number(e.target.value))}
          >
            <option value="">Unallocated</option>
            {b.items
              .filter(
                (r: Item) =>
                  r.module === "Invoices" &&
                  !r.archived &&
                  r.currency === v.currency,
              )
              .map((r: Item) => (
                <option key={r.id} value={r.id}>
                  #{r.id} · {r.client} · {r.title}
                </option>
              ))}
          </select>
        </label>
      )}
      {v.module === "Grades" && (
        <label>
          Semester
          <input
            maxLength={40}
            value={v.term || ""}
            onChange={(e) => patch("term", e.target.value)}
          />
        </label>
      )}
      {v.module === "Attendance" && (
        <label>
          Attendance target (%)
          <input
            type="number"
            min="1"
            max="100"
            placeholder="75"
            value={v.attendanceTarget || ""}
            onChange={(e) => patch("attendanceTarget", e.target.value)}
          />
        </label>
      )}
      {v.type === "Ticket" && (
        <details>
          <summary>Ticket activity</summary>
          <label>
            Request type
            <select
              value={v.requestKind || ""}
              onChange={(e) => patch("requestKind", e.target.value)}
            >
              <option value="">Unspecified</option>
              {[
                "Incident",
                "Service request",
                "Access request",
                "Bug",
                "Change request",
              ].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Private notes
            <textarea
              maxLength={5000}
              value={v.internal || ""}
              onChange={(e) => patch("internal", e.target.value)}
            />
          </label>
          {(v.comments || []).map((c: Item, i: number) => (
            <p key={i}>
              {new Date(c.at).toLocaleString()} · {c.body}
            </p>
          ))}
          <label>
            New comment
            <textarea
              maxLength={1000}
              value={comment}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={!comment.trim()}
            onClick={() => {
              patch("comments", [
                ...(v.comments || []),
                { body: comment.trim(), at: Date.now() },
              ]);
              write("");
            }}
          >
            Add to draft
          </button>
        </details>
      )}
    </>
  );
}
export function ModuleSummary({ records, current, b, update }: any) {
  if (current === "Service desk")
    return (
      <label>
        Default SLA hours for new tickets
        <input
          type="number"
          min="1"
          max="8760"
          defaultValue={b.slaHours || ""}
          placeholder="No default"
          onBlur={(e) => {
            const h = +e.target.value;
            if (e.target.validity.valid && h !== Number(b.slaHours || 0))
              update((n: Item) => (n.slaHours = h));
          }}
        />
      </label>
    );
  return null;
}
export function RecordActions({ r, b, today, update, edit }: any) {
  const [invoice, show] = useState(false);
  const change = (updates: Item) =>
    update((n: Item) =>
      Object.assign(
        n.items.find((x: Item) => x.id === r.id),
        updates,
      ),
    );
  const checks: string[] = r.checks || [];
  const balance = r.module === "Invoices" ? invoiceBalance(r, b.items) : 0;
  const target = +r.attendanceTarget || 75;
  const needed = attendanceNeeded(+r.attended, +r.classes, target);
  return (
    <>
      <WorkflowActions {...{ r, b, today, change, edit }} />
      {r.type === "Ticket" && r.status === 3 && (
        <button onClick={() => change({ status: 0 })}>Reopen</button>
      )}
      {r.type === "Ticket" &&
        r.status !== 3 &&
        r.sla &&
        Date.parse(r.sla) < Date.now() && <strong>Escalation due</strong>}
      {r.module === "Attendance" && (
        <small>
          {target}% target ·{" "}
          {needed === null
            ? "Cannot reach 100% this term"
            : needed
              ? "Attend the next " + needed + " classes"
              : "On target"}
        </small>
      )}
      {["Exams", "Contracts", "Certifications"].includes(r.module) &&
        r.date && (
          <span>
            {Math.round((Date.parse(r.date) - Date.parse(today)) / 86400000)}{" "}
            days from today
          </span>
        )}
      {["Habits", "Routines"].includes(r.module) && (
        <>
          <button
            aria-pressed={checks.includes(today)}
            onClick={() =>
              change({
                checks: checks.includes(today)
                  ? checks.filter((x) => x !== today)
                  : [...checks, today],
              })
            }
          >
            Done today
          </button>
          <small>{activityStreak(checks, today)} day streak</small>
        </>
      )}
      {r.module === "Reading" && Number(r.details?.["Total pages"]) > 0 && (
        <progress
          aria-label={r.title + " pages read"}
          max={+r.details["Total pages"]}
          value={Number(r.details.Page) || 0}
        />
      )}
      {r.module === "Invoices" && (
        <>
          <span>
            Balance · {r.currency} {balance.toFixed(2)}
          </span>
          {balance > 0 && r.currency && (
            <button
              onClick={() =>
                edit({
                  date: today,
                  title: r.title,
                  type: "Task",
                  status: 0,
                  owner: "Me",
                  group: r.group,
                  priority: 2,
                  module: "Payments",
                  amount: balance.toFixed(2),
                  currency: r.currency,
                  invoiceId: r.id,
                })
              }
            >
              Record payment
            </button>
          )}
          <button onClick={() => show(true)}>Invoice</button>
          {invoice && (
            <dialog
              aria-label="Invoice preview"
              className="invoice"
              ref={(node) => {
                if (node && !node.open) node.showModal();
              }}
              onClose={() => show(false)}
            >
              <h2>Invoice #{r.id}</h2>
              <p>
                {r.issuer} · Bill to {r.client}
              </p>
              <p>Due {r.date}</p>
              <p>{r.title}</p>
              <p>{r.notes}</p>
              <p>
                Total · {r.currency} {Number(r.amount).toFixed(2)}
              </p>
              <strong>
                Balance · {r.currency} {balance.toFixed(2)}
              </strong>
              <div className="actions">
                <button onClick={() => window.print()}>
                  Print or save PDF
                </button>
                <button onClick={() => show(false)}>Close</button>
              </div>
            </dialog>
          )}
        </>
      )}
    </>
  );
}
