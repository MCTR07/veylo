import { overlaps } from "./premium.ts";
type Row = Record<string, any>;
export function billableInvoice(row: Row, rows: Row[], today: string) {
  if (
    row.archived ||
    row.module !== "Billable hours" ||
    !Number.isSafeInteger(row.id)
  )
    throw Error("Select a saved time entry.");
  if (
    rows.some(
      (x) =>
        x.module === "Invoices" && !x.archived && x.billingEntry === row.id,
    )
  )
    throw Error("An invoice already covers this entry.");
  const client = row.details?.Client?.trim(),
    currency = row.details?.Currency?.trim().toUpperCase();
  const rate = row.details?.["Hourly rate"]?.trim(),
    minutes = Number(row.minutes);
  if (
    !client ||
    !currency ||
    !/^[A-Z]{3}$/.test(currency) ||
    !/^\d{1,8}(?:\.\d{1,2})?$/.test(rate) ||
    !(Number(rate) > 0) ||
    !Number.isSafeInteger(minutes) ||
    minutes < 1 ||
    minutes > 1440
  )
    throw Error(
      "Enter a client, three-letter currency, positive hourly rate with up to two decimals and 1–1,440 minutes.",
    );
  const cents = Math.round((Math.round(Number(rate) * 100) * minutes) / 60);
  if (cents < 1) throw Error("The invoice amount rounds to zero.");
  return {
    module: "Invoices",
    title: row.title,
    group: row.group,
    space: "Work",
    type: "Task",
    priority: 2,
    status: 0,
    owner: "Me",
    client,
    currency,
    date: today,
    billingEntry: row.id,
    amount: (cents / 100).toFixed(2),
    notes:
      minutes +
      " minutes at " +
      currency +
      " " +
      rate +
      " per hour. Time entry #" +
      row.id +
      ".",
  };
}
export function objectiveProgress(fields: Row) {
  const { Target: target, Current: current, Baseline: baseline } = fields;
  if (!String(target ?? "").trim() || !String(current ?? "").trim())
    return null;
  const initial = Number(baseline || 0),
    value = Number(current),
    goal = Number(target);
  if (![initial, value, goal].every(Number.isFinite) || initial === goal)
    return null;
  return Math.round(((value - initial) / (goal - initial)) * 100);
}
export function courseTotals(
  records: Row[],
  maximum: number,
  weighted: boolean,
) {
  if (!Number.isFinite(maximum) || maximum <= 0) return null;
  let score = 0,
    units = 0;
  for (const r of records) {
    const pts = Number(r.points),
      weight = weighted ? Number(r.credits) : 1;
    if (
      r.points == null ||
      String(r.points).trim() === "" ||
      !Number.isFinite(pts) ||
      pts < 0 ||
      pts > maximum ||
      !Number.isFinite(weight) ||
      weight <= 0
    )
      return null;
    score += pts * weight;
    units += weight;
  }
  return units ? (score / units).toFixed(2) : null;
}
export function agenda(records: Row[]) {
  const sorted = records
    .filter((r) => !r.archived && r.date)
    .sort((a, b) =>
      (a.date + (a.time || "z")).localeCompare(b.date + (b.time || "z")),
    );
  const collision = new Set<number>();
  let latest: Row | undefined,
    end = 0;
  for (const row of sorted) {
    if (!row.time || row.status === 3) continue;
    if (latest && overlaps(latest, row)) {
      collision.add(row.id);
      collision.add(latest.id);
    }
    const until =
      Date.parse(row.date + "T" + row.time) + (+row.minutes || 30) * 60000;
    if (until > end) {
      latest = row;
      end = until;
    }
  }
  return sorted.map((r) => ({ ...r, id: r.id, conflict: collision.has(r.id) }));
}
export function decision(r: Row, outcome: string, reason: string, at: number) {
  const by = r.details?.Approver?.trim();
  if (
    r.module !== "Approvals" ||
    !by ||
    !reason.trim() ||
    reason.length > 500 ||
    !["Approved", "Declined", "Needs changes"].includes(outcome)
  )
    throw Error("Record the approver and a brief reason for the decision.");
  return {
    details: { ...r.details, Decision: outcome, Reason: reason.trim() },
    status: outcome === "Needs changes" ? 1 : 3,
    decisions: [
      ...(r.decisions || []).slice(-49),
      { outcome, reason: reason.trim(), by, at },
    ],
  };
}
export function projectRollup(records: Row[], sessions: Row[]) {
  const active = records.filter((r) => !r.archived);
  const ids = new Set(active.map((x) => x.id));
  const completed = active.filter((r) => r.status === 3).length;
  return {
    open: active.length - completed,
    completed,
    estimate: active.reduce((total, r) => total + (Number(r.minutes) || 0), 0),
    focus: sessions
      .filter((s) => ids.has(s.task))
      .reduce((total, r) => total + (Number(r.minutes) || 0), 0),
  };
}

export function ledger(items: Row[], month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("Choose a month.");
  const groups = new Map<string, { income: bigint; expenses: bigint }>();
  let invalid = 0;
  for (const item of items) {
    if (
      item.archived ||
      !["Revenue", "Expenses"].includes(item.module) ||
      !item.date?.startsWith(month + "-")
    )
      continue;
    const parts = /^(\d{1,14})(?:\.(\d{1,2}))?$/.exec(String(item.amount));
    const code = item.currency;
    const date = new Date(item.date + "T12:00Z");
    if (
      !parts ||
      typeof code !== "string" ||
      !/^[A-Z]{3}$/.test(code) ||
      !Number.isFinite(+date) ||
      date.toISOString().slice(0, 10) !== item.date
    ) {
      invalid++;
      continue;
    }
    const group = groups.get(code) || { income: 0n, expenses: 0n };
    const amount =
      BigInt(parts[1]) * 100n + BigInt((parts[2] || "").padEnd(2, "0"));
    group[item.module === "Revenue" ? "income" : "expenses"] += amount;
    groups.set(code, group);
  }
  const format = (value: bigint) => {
    const cents = (value < 0n ? -value : value).toString().padStart(3, "0");
    return (value < 0n ? "-" : "") + cents.slice(0, -2) + "." + cents.slice(-2);
  };
  const totals = [...groups.keys()].sort().map((currency) => {
    const { income, expenses } = groups.get(currency)!;
    return {
      currency,
      income: format(income),
      expenses: format(expenses),
      balance: format(income - expenses),
    };
  });
  return { totals, invalid };
}
