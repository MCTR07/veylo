import { useState } from "react";
import {
  billableInvoice,
  ledger,
  objectiveProgress,
  decision,
  agenda,
  courseTotals,
  projectRollup,
} from "./workflows";
type Item = Record<string, any>;
function MonthlyLedger({ items, today }: { items: Item[]; today: string }) {
  const [month, choose] = useState(today.slice(0, 7));
  const { totals, invalid } = ledger(items, month);
  return (
    <details>
      <summary>Monthly revenue and expenses</summary>
      <label>
        Statement month
        <input
          type="month"
          value={month}
          onChange={(e) => {
            if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value))
              choose(e.target.value);
          }}
        />
      </label>
      {totals.map((t) => (
        <p key={t.currency}>
          <strong>{t.currency}</strong> · Revenue {t.income} · Expenses{" "}
          {t.expenses} · Difference {t.balance}
        </p>
      ))}
      {!totals.length && <p>No valid entries for this month.</p>}
      {!!invalid && (
        <p role="status">
          Excluded {invalid} entries. Check date, currency and amount.
        </p>
      )}
      <p>
        This statement uses your dated revenue and expense entries. It excludes
        invoices and payments to avoid counting the same transaction twice. It
        provides no financial advice.
      </p>
    </details>
  );
}
export function WorkSummary({ current, records, b, edit, update, today }: any) {
  if (["Revenue", "Expenses"].includes(current))
    return <MonthlyLedger items={b.items} today={today} />;
  if (current === "Grades") {
    const maximum = b.gradeScale || 10,
      weighted = b.gradeWeight !== false;
    const overall = courseTotals(records, maximum, weighted);
    const semesters = [
      ...new Set<string>(records.map((r: Item) => r.term || "No semester")),
    ];
    return (
      <>
        <label>
          Maximum grade points
          <input
            type="number"
            min="1"
            max="100"
            step="0.01"
            defaultValue={maximum}
            onBlur={(e) => {
              const value = +e.target.value;
              if (e.target.validity.valid && value >= 1) {
                if (maximum !== value)
                  update((n: Item) => (n.gradeScale = value));
              } else e.target.value = String(maximum);
            }}
          />
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={weighted}
            onChange={(e) => {
              const on = e.target.checked;
              update((n: Item) => (n.gradeWeight = on));
            }}
          />
          Weight by course credits
        </label>
        <p>
          CGPA ·{" "}
          {overall
            ? overall + " / " + maximum
            : !records.length
              ? "No grades recorded."
              : "Check grade points and credits against the selected scale."}
        </p>
        {semesters.map((term) => (
          <p key={term}>
            {term} · GPA{" "}
            {courseTotals(
              records.filter((x: Item) => (x.term || "No semester") === term),
              maximum,
              weighted,
            ) ?? "Check scale"}
          </p>
        ))}
      </>
    );
  }
  if (
    [
      "Timetable",
      "Study sessions",
      "Academic calendar",
      "Business calendar",
      "Meetings",
      "Revision",
    ].includes(current)
  ) {
    const days: Item[] = agenda(records);
    return (
      <details>
        <summary>Chronological schedule</summary>
        <p>Conflicts use a 30-minute duration when no estimate is available.</p>
        {!days.length && <p>No dates recorded.</p>}
        {days.map((r) => (
          <div key={r.id} className="actions">
            <button
              onClick={() => edit(records.find((x: Item) => x.id === r.id))}
            >
              {r.date} · {r.time || "Anytime"} · {r.title}{" "}
              {r.details?.Room || ""}
            </button>
            {r.conflict && <strong>Time conflict</strong>}
          </div>
        ))}
      </details>
    );
  }
  if (
    [
      "Projects",
      "DSA",
      "Coding practice",
      "Sprints",
      "Backlog",
      "Study goals",
      "Assignments",
      "Research",
      "Releases",
      "Placement",
      "Internships",
    ].includes(current)
  ) {
    const stats = projectRollup(records, b.sessions || []);
    const groups = new Map<string, Item[]>();
    for (const r of records) {
      const name =
        r.details?.Topic ||
        r.details?.Difficulty ||
        r.details?.Stage ||
        r.details?.Subject ||
        r.details?.Company ||
        r.details?.Epic ||
        r.details?.Owner ||
        "Other";
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name)!.push(r);
    }
    return (
      <details>
        <summary>Progress by group</summary>
        <p>
          {stats.open} open · {stats.completed} complete · {stats.estimate}{" "}
          estimated minutes · {stats.focus} recorded focus minutes
        </p>
        {[...groups].map(([name, list]) => (
          <div key={name}>
            <label>
              {name} · {list.filter((x) => x.status === 3).length} of{" "}
              {list.length}
              <progress
                value={list.filter((x) => x.status === 3).length}
                max={list.length}
              />
            </label>
            {list
              .filter((x) => x.status !== 3)
              .map((r) => (
                <button key={r.id} onClick={() => edit(r)}>
                  Review {r.title}
                </button>
              ))}
          </div>
        ))}
      </details>
    );
  }
  return null;
}
export function WorkflowActions({ r, b, today, change, edit }: any) {
  const [error, say] = useState("");
  if (r.module === "Billable hours") {
    const invoice = b.items.find(
      (x: Item) =>
        x.module === "Invoices" && !x.archived && x.billingEntry === r.id,
    );
    return (
      <>
        <button
          onClick={() => {
            try {
              say("");
              edit(invoice || billableInvoice(r, b.items, today));
            } catch (error) {
              say((error as Error).message);
            }
          }}
        >
          {invoice ? "Open invoice #" + invoice.id : "Draft invoice"}
        </button>
        {error && <small role="alert">{error}</small>}
      </>
    );
  }
  if (["Goals", "Objectives"].includes(r.module)) {
    const score = objectiveProgress(r.details || {});
    return score == null ? (
      <small>Enter a current value and a distinct numeric target.</small>
    ) : (
      <label>
        Progress · {score}%
        <progress value={Math.min(100, Math.max(0, score))} max={100} />
      </label>
    );
  }
  if (r.module === "Approvals")
    return (
      <details>
        <summary>Decision record · {r.details?.Decision || "Pending"}</summary>
        <p>
          Personal tracking only. Record the decision you received from{" "}
          {r.details?.Approver || "the approver"}. No request is sent.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            try {
              const next = decision(
                r,
                String(fields.get("outcome")),
                String(fields.get("reason")),
                Date.now(),
              );
              change(next);
              say("");
              e.currentTarget.reset();
            } catch (error) {
              say((error as Error).message);
            }
          }}
        >
          <label>
            Outcome
            <select name="outcome">
              {["Approved", "Needs changes", "Declined"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Reason for decision
            <input name="reason" required maxLength={500} />
          </label>
          <button>Record decision</button>
        </form>
        {error && <small role="alert">{error}</small>}
        {(r.decisions || [])
          .slice()
          .reverse()
          .map((d: Item, i: number) => (
            <p key={i}>
              {new Date(d.at).toLocaleString()} · {d.by} · {d.outcome} ·{" "}
              {d.reason}
            </p>
          ))}
      </details>
    );
  return null;
}
