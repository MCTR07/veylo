type Item = Record<string, any>;
export const slaOptions: Record<string, string> = {
  priority0: "Critical priority",
  priority1: "High priority",
  priority2: "Medium priority",
  priority3: "Low priority",
  severity3: "Critical severity",
  severity2: "Major severity",
  severity1: "Minor severity",
};
export function validSlaRules(value: unknown) {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([key, n]) =>
        Object.hasOwn(slaOptions, key) &&
        Number.isInteger(n) &&
        n >= 1 &&
        n <= 525600,
    )
  );
}
export function validHours(value: unknown) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 8760
  );
}
export function ticketRule(board: Item, row: Item) {
  const rules = validSlaRules(board.slaRules) ? board.slaRules : {};
  let match: { source: string; minutes: number } | null = null;
  for (const source of ["priority" + row.priority, "severity" + row.severity]) {
    if (
      Object.hasOwn(rules, source) &&
      (!match || rules[source] < match.minutes)
    )
      match = { source, minutes: rules[source] };
  }
  if (match) return match;
  return validHours(board.slaHours) && board.slaHours
    ? { source: "default", minutes: board.slaHours * 60 }
    : null;
}

// Only new tickets receive a deadline. Reopening or changing a rule must not
// silently reset a commitment. A copied automatic deadline needs a fresh clock.
export function recordSla(
  row: Item,
  previous: Item | undefined,
  board: Item,
  now: number,
) {
  if (previous && previous.sla !== row.sla) delete row.slaRule;
  if (row.type !== "Ticket" || previous?.type === "Ticket") return;
  if (!previous && row.slaRule) {
    delete row.slaRule;
    delete row.sla;
  }
  if (row.sla) return;
  const rule = ticketRule(board, row);
  if (!rule) return;
  row.sla = new Date(now + rule.minutes * 60000).toISOString();
  row.slaRule = rule.source;
}
export function inputTime(value: string) {
  const d = new Date(value);
  if (!Number.isFinite(+d)) return "";
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function manualDeadline(value: string) {
  if (!value) return "";
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) || inputTime(value) !== value)
    throw Error("Choose a real local date and time for the SLA deadline.");
  return new Date(value).toISOString();
}
export function ticketAge(r: Item, now: number) {
  if (!Number.isSafeInteger(r.createdAt) || r.createdAt <= 0) return "";
  const resolved = r.status === 3;
  const end = resolved ? r.completedAt : now;
  if (!Number.isFinite(end) || end < r.createdAt) return "";
  const mins = Math.ceil((end - r.createdAt) / 60000),
    h = Math.floor(mins / 60);
  const value =
    mins >= 1440
      ? Math.floor(h / 24) + " d " + (h % 24) + " h"
      : mins >= 60
        ? h + " h " + (mins % 60) + " min"
        : mins + " min";
  return (resolved ? "Resolved in " : "Open for ") + value;
}
