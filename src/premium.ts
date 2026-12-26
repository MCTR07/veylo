type Item = Record<string, any>;
const day = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function occurrences(date: string, frequency: string, count: number) {
  const start = new Date(date + "T12:00");
  if (
    day(start) !== date ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 100 ||
    !["Daily", "Weekly", "Monthly"].includes(frequency)
  )
    throw Error("Choose a real date and 1–100 events.");
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    if (frequency === "Monthly") {
      d.setDate(1);
      d.setMonth(d.getMonth() + i);
      d.setDate(
        Math.min(
          start.getDate(),
          new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
        ),
      );
    } else d.setDate(d.getDate() + i * (frequency === "Weekly" ? 7 : 1));
    return day(d);
  });
}
const stamp = (r: Item) => new Date(r.date + "T" + r.time).getTime();
export function overlaps(a: Item, b: Item) {
  if (
    !a.time ||
    !b.time ||
    a.archived ||
    b.archived ||
    a.status === 3 ||
    b.status === 3
  )
    return false;
  return (
    stamp(a) < stamp(b) + (+b.minutes || 30) * 60000 &&
    stamp(b) < stamp(a) + (+a.minutes || 30) * 60000
  );
}
export function changeBlock(
  rows: Item[],
  id: number,
  fields: { date?: string; time?: string; minutes?: number },
  allow = false,
) {
  const item = rows.find((r) => r.id === id);
  if (!item || item.archived || item.locked)
    throw Error("This block is locked or unavailable.");
  const next = { ...item, ...fields, id };
  if (
    next.time &&
    (!Number.isFinite(stamp(next)) ||
      new Date(stamp(next)).toTimeString().slice(0, 5) !== next.time)
  )
    throw Error("Invalid local time.");
  if (
    fields.minutes !== undefined &&
    (!Number.isInteger(fields.minutes) ||
      fields.minutes < 1 ||
      fields.minutes > 1440)
  )
    throw Error("Choose 1–1,440 minutes.");
  if (!allow && rows.some((r) => r.id !== id && overlaps(next, r)))
    throw Error("Scheduling conflict. Keep both blocks?");
  return next;
}
export function quiet(start: string, end: string, current: string) {
  if (!start || !end || start === end) return false;
  return start < end
    ? current >= start && current < end
    : current >= start || current < end;
}
export function inkFor(hex: string) {
  if (!/^#[a-f\d]{6}$/i.test(hex)) return "#000000";
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((s) => parseInt(s, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05)
    ? "#000000"
    : "#ffffff";
}
export function stats(rows: Item[], sessions: Item[]) {
  const ids = new Set(rows.map((x) => x.id));
  const tickets = rows.filter(
    (x) =>
      x.type === "Ticket" &&
      x.status === 3 &&
      x.completedAt &&
      Number.isFinite(Date.parse(x.sla)),
  );
  return {
    estimated: rows.reduce((sum, r) => sum + (+r.minutes || 0), 0),
    actual: sessions
      .filter((s) => ids.has(s.task))
      .reduce((sum, s) => sum + Number(s.minutes), 0),
    within: tickets.filter((t) => t.completedAt <= Date.parse(t.sla)).length,
    measured: tickets.length,
  };
}

export function noticesDue(b: Item, now: Date) {
  const prefs = b.alerts || {};
  return (b.items as Item[]).flatMap((r) => {
    if (r.archived || r.status === 3) return [];
    const date =
      r.deadline && (!r.date || r.deadline < r.date) ? r.deadline : r.date;
    const kind = r.meeting
      ? "meeting"
      : r.type === "Ticket"
        ? "ticket"
        : r.deadline
          ? "deadline"
          : "task";
    if (!date || prefs[kind] === false) return [];
    const time = date === r.date && r.time ? r.time : "00:00";
    const due = new Date(date + "T" + time).valueOf();
    const id = r.id + "@" + date;
    if (
      !Number.isFinite(due) ||
      due > now.valueOf() + (Number(prefs.lead) || 0) * 60000 ||
      b.snooze?.[id] > now.valueOf()
    )
      return [];
    return [
      {
        id,
        title: date + (r.time ? " " + time : "") + " · " + r.title,
        kind,
        r,
        due,
      },
    ];
  });
}
export function priorityGrid(items: Item[], today: string) {
  const sections: Item[][] = [[], [], [], []];
  for (const r of items) {
    if (r.archived || r.status === 3) continue;
    const due = r.date && r.date <= today;
    sections[(r.priority < 2 ? 0 : 2) + (due ? 0 : 1)].push(r);
  }
  return sections;
}
export function timeline(items: Item[]) {
  const slot = (r: Item) =>
    (r.date || "9999-12-31") + " " + (r.time || "99:99");
  return items
    .filter((r) => !r.archived)
    .sort((a, b) => slot(a).localeCompare(slot(b)));
}
export function rememberFilter(list: Item[], input: string, value: Item) {
  const name = input.trim(),
    rules: Record<string, string> = {};
  const keep = list.filter((x) => x.name !== name);
  if (!name || name.length > 48 || keep.length >= 24)
    throw Error("Choose a name up to 48 characters. Save at most 24 filters.");
  for (const k of ["status", "priority", "type", "group", "sort"]) {
    const v = value[k];
    if (v == null || v === "") continue;
    if (
      typeof v !== "string" ||
      v.length > 120 ||
      (["status", "priority"].includes(k) && !/^[0-3]$/.test(v)) ||
      (k === "type" && !["Task", "Ticket"].includes(v)) ||
      (k === "sort" && !["date", "priority"].includes(v))
    )
      throw Error("Choose a valid filter.");
    rules[k] = v;
  }
  return [...keep, { name, rules }];
}

export function recordInsights(previous: Item, next: Item, now: Date) {
  const today = day(now);
  const scheduled = next.items.filter(
    (r: Item) => !r.archived && r.date && r.date <= today,
  );
  const sample = {
    date: today,
    scheduled: scheduled.length,
    complete: scheduled.filter((r: Item) => r.status === 3).length,
    overdue: scheduled.filter((r: Item) => r.status !== 3 && r.date < today)
      .length,
  };
  if (scheduled.length || next.observations?.length)
    next.observations = [
      ...(next.observations || []).filter((x: Item) => x.date !== today),
      sample,
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-90);
  const before = new Set<string>(previous.seen || []),
    after = new Set<string>(next.seen || []);
  const events: Item[] = [];
  function add(id: string, action: string) {
    if (id.length <= 110) events.push({ id, action, at: now.getTime() });
  }
  for (const id of after) if (!before.has(id)) add(id, "Read");
  if (after.size < before.size)
    for (const id of before) if (!after.has(id)) add(id, "Unread");
  for (const [id, value] of Object.entries(next.snooze || {}))
    if (value !== previous.snooze?.[id]) add(id, "Snoozed");
  if (events.length)
    next.noticeHistory = [...events, ...(next.noticeHistory || [])].slice(
      0,
      100,
    );
}
export type RecentBoard = { id: string; name: string };
export function recentBoards(list: RecentBoard[], id: string, name: string) {
  return [{ id, name }, ...list.filter((b) => b.id !== id)].slice(0, 5);
}
export function seriesUpdate(rows: Item[], origin: Item) {
  if (!origin.series || origin.locked)
    throw Error("Choose an unlocked series.");
  const eligible = rows.filter(
    (r) =>
      r.series === origin.series &&
      r.date > origin.date &&
      !r.archived &&
      !r.locked &&
      r.status !== 3,
  );
  const changes = eligible.map((r) =>
    changeBlock(
      [r],
      r.id,
      { time: origin.time, minutes: origin.minutes },
      true,
    ),
  );
  const mapping = new Map(changes.map((r) => [r.id, r]));
  const conflict = changes.some((x) =>
    rows.some((r) => r.id !== x.id && overlaps(x, mapping.get(r.id) || r)),
  );
  return { changes, conflict };
}
