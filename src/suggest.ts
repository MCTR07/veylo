import { workHours } from "./workHours.ts";
type Task = {
  id: number;
  title: string;
  date: string;
  time?: string;
  minutes?: number;
  status: number;
  priority: number;
  archived?: boolean;
  locked?: boolean;
  deadline?: string;
  type?: string;
  sla?: string;
  dependencies?: number[];
  meeting?: boolean;
};
const pad = (x: number) => String(x).padStart(2, "0");
const clock = (x: number) => pad(Math.floor(x / 60)) + ":" + pad(x % 60);
export function capture(raw: string, today: string) {
  let deadline = "";
  let date = today,
    time = "",
    priority = 2,
    minutes = 30;
  const title = raw
    .trim()
    .replace(
      /(\b(?:am|pm|tomorrow|today|minutes|mins|sunday|monday|tuesday|wednesday|thursday|friday|saturday)|\d\d:\d\d|\d{4}-\d\d-\d\d)[.!?]$/i,
      "$1",
    )
    .replace(/^(?:add|create|schedule) (?:a )?(?:task )?/i, "")
    .replace(
      /\b(before|by) (Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|\d{4}-\d\d-\d\d)\b/i,
      (_, when, value) => {
        const target = [
          "sunday",
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday",
          "saturday",
        ].indexOf(value.toLowerCase());
        const due =
          target < 0
            ? value
            : shiftDay(
                today,
                (target - new Date(today + "T12:00").getDay() + 7) % 7 || 7,
              );
        if (shiftDay(due, 0) !== due) throw Error("Invalid due date");
        deadline = shiftDay(due, when.toLowerCase() === "before" ? -1 : 0);
        return "";
      },
    )
    .replace(/\b(today|tomorrow|\d{4}-\d\d-\d\d)\b/i, (_, d) => {
      const base = new Date(today + "T12:00");
      base.setDate(base.getDate() + 1);
      date =
        d.toLowerCase() === "tomorrow"
          ? [
              base.getFullYear(),
              pad(base.getMonth() + 1),
              pad(base.getDate()),
            ].join("-")
          : d.toLowerCase() === "today"
            ? today
            : d;
      return "";
    })
    .replace(/\bat (\d{1,2})(?::(\d\d))?\s*(am|pm)?\b/i, (_, h, m, ap) => {
      if (+h > 23 || +m > 59 || (ap && (+h < 1 || +h > 12)))
        throw Error("Invalid time");
      time =
        pad(ap ? (+h % 12) + (ap.toLowerCase() === "pm" ? 12 : 0) : +h) +
        ":" +
        (m || "00");
      return "";
    })
    .replace(/\bfor (\d{1,3}) (?:min|minutes|mins)\b/i, (_, n) => {
      minutes = Math.max(1, +n);
      return "";
    })
    .replace(/\b(critical|urgent|high priority|low priority)\b/i, (_, p) => {
      priority = /low/i.test(p) ? 3 : /high/i.test(p) ? 1 : 0;
      return "";
    })
    .replace(/\s+/g, " ")
    .trim();
  return {
    title,
    date,
    time,
    priority,
    minutes,
    ...(deadline ? { deadline } : {}),
  };
}
export function shiftDay(day: string, offset: number) {
  const d = new Date(day + "T12:00");
  d.setDate(d.getDate() + offset);
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
}
const lengthOf = (r: Task) => Math.max(1, +r.minutes! || 30);
const when = (day: string, time: string) =>
  new Date(day + "T" + time).valueOf() / 60000;
const dayOf = (t: number) => {
  const d = new Date(t * 60000);
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
};
function slaLimit(task: Task) {
  const time =
    task.type === "Ticket" && task.sla
      ? Date.parse(task.sla) / 60000
      : Infinity;
  return Number.isFinite(time) ? time : Infinity;
}
function dueLimit(task: Task) {
  return Math.min(
    slaLimit(task),
    task.deadline ? when(shiftDay(task.deadline, 1), "00:00") : Infinity,
  );
}
export function overdueCritical(items: Task[], today: string, now: Date) {
  return items.filter((r) => {
    if (r.type !== "Ticket" || r.priority !== 0 || r.status === 3 || r.archived)
      return false;
    const due = dueLimit(r);
    return Number.isFinite(due)
      ? due <= now.valueOf() / 60000
      : !!r.date && r.date < today;
  });
}
export function suggest(
  items: Task[],
  profile: any,
  day: string,
  now: Date,
  rest = 5,
  targetMinutes = Infinity,
) {
  const { windows, capacity, issue } = workHours(day, profile);
  const work = windows.length > 0;
  const start = windows[0]?.start ?? Infinity;
  const end = windows.at(-1)?.end ?? -Infinity;
  const floor = Math.max(start, Math.ceil(now.valueOf() / 300000) * 5);
  const active = items.filter((r) => !r.archived && r.status !== 3);
  const planned = active.filter((r) => r.date === day);
  const occupied = active
    .filter((r) => r.time && r.date)
    .map((r) => {
      const a = when(r.date, r.time!);
      return [a, a + lengthOf(r)];
    })
    .filter(([a, b]) => b + rest > start && a < end + rest);
  const fixed = new Map(
    items
      .filter((r) => !r.archived && r.time)
      .map((r) => [r.id, when(r.date, r.time!) + lengthOf(r)]),
  );
  const complete = new Set(
    items.filter((r) => r.status === 3).map((r) => r.id),
  );
  const todo = planned
    .filter((r) => !r.time && !r.locked && !r.meeting)
    .sort((a, b) => dueLimit(a) - dueLimit(b) || a.priority - b.priority);
  const slots: (Task & { reason?: string })[] = [];
  let load = occupied.reduce(
    (sum, [a, b]) => sum + Math.max(0, Math.min(b, end) - Math.max(a, start)),
    0,
  );
  function find(min: number, duration: number) {
    occupied.sort((a, b) => a[0] - b[0]);
    for (const window of windows) {
      let at = Math.max(min, window.start);
      while (at + duration <= window.end) {
        for (const [a, b] of occupied) {
          if (at + duration + rest <= a) break;
          if (at < b + rest) at = b + rest;
        }
        if (at + duration > window.end) break;
        // A second copy of a repeated device-local time cannot be saved unambiguously.
        const date = new Date(at * 60000);
        if (
          when(dayOf(at), clock(date.getHours() * 60 + date.getMinutes())) ===
          at
        )
          return at;
        at++;
      }
    }
    return Infinity;
  }
  while (todo.length) {
    const index = todo.findIndex((r) =>
      (r.dependencies || []).every((id) => complete.has(id) || fixed.has(id)),
    );
    if (index < 0) {
      slots.push(
        ...todo.map((r) => ({
          ...r,
          time: "",
          reason: "Waiting on dependency",
        })),
      );
      break;
    }
    const r = todo.splice(index, 1)[0];
    if (!Number.isFinite(dueLimit(r)) && load >= targetMinutes) {
      slots.push({ ...r, time: "", reason: "Later work period" });
      continue;
    }
    const earliest = (r.dependencies || []).reduce(
      (min, id) =>
        Math.max(min, complete.has(id) ? min : fixed.get(id)! + rest),
      floor,
    );
    const at = find(earliest, lengthOf(r)),
      finish = at + lengthOf(r);
    const deadline = dueLimit(r);
    const late =
      Number.isFinite(deadline) &&
      (Number.isFinite(finish) ? finish : earliest + lengthOf(r)) > deadline;
    if (!work || finish > end || late) {
      slots.push({
        ...r,
        time: "",
        reason:
          issue ||
          (!late
            ? "No slot"
            : slaLimit(r) === deadline
              ? "SLA at risk"
              : "Deadline at risk"),
      });
      continue;
    }
    load += lengthOf(r);
    occupied.push([at, finish]);
    fixed.set(r.id, finish);
    const d = new Date(at * 60000);
    slots.push({
      ...r,
      date: dayOf(at),
      time: clock(d.getHours() * 60 + d.getMinutes()),
    });
  }
  const free = find(floor, 25);
  return {
    slots,
    work,
    minutes: planned.reduce((s, r) => s + lengthOf(r), 0),
    capacity,
    issue,
    focus:
      work && free + 25 <= end ? new Date(free * 60000).toLocaleString() : null,
  };
}

// Preview only. A new date is assigned to a flexible task only after user review.
export function horizon(
  items: Task[],
  profile: any,
  day: string,
  count: number,
  now: Date,
  rest: number,
  carry = false,
): ReturnType<typeof suggest>["slots"] {
  if (profile.balanceWork && count > 1) {
    const normal = horizon(
      items,
      { ...profile, balanceWork: false },
      day,
      count,
      now,
      rest,
      carry,
    );
    const even = planPeriod(items, profile, day, count, now, rest, carry);
    const offered = new Set(even.filter((x) => x.time).map((x) => x.id));
    // A gentler workload must never cost a feasible task its slot.
    return normal.every((x) => !x.time || offered.has(x.id)) ? even : normal;
  }
  return planPeriod(items, profile, day, count, now, rest, carry);
}
function planPeriod(
  items: Task[],
  profile: any,
  day: string,
  count: number,
  now: Date,
  rest: number,
  carry: boolean,
) {
  const working = items.map((r) => ({ ...r }));
  const limit = shiftDay(day, count);
  const queue = working.filter(
    (r) =>
      !r.archived &&
      !r.locked &&
      !r.meeting &&
      !r.time &&
      r.status !== 3 &&
      r.date &&
      r.date < limit &&
      (carry || r.date >= day),
  );
  const result: ReturnType<typeof suggest>["slots"] = [];
  const reasons = new Map();
  const indexed = new Map(queue.map((r) => [r.id, r]));
  const periods =
    profile.balanceWork && count > 1
      ? Array.from({ length: count }, (_, i) =>
          workHours(shiftDay(day, i), profile),
        ).filter((p) => p.windows.some((w) => w.end * 60000 > now.valueOf()))
      : [];

  for (let i = 0; i < count; i++) {
    const target = shiftDay(day, i);
    for (const r of queue) if (!r.time && r.date < target) r.date = target;
    let budget = Infinity;
    if (periods.length) {
      const start = workHours(target, profile).windows[0]?.start;
      const remaining = periods.filter((p) => p.windows[0].start >= start);
      if (remaining.length > 1) {
        const limit = remaining.at(-1)!.windows.at(-1)!.end;
        const fixed = working.filter(
          (r) =>
            r.time &&
            !r.archived &&
            r.status !== 3 &&
            when(r.date, r.time) >= start &&
            when(r.date, r.time) < limit,
        );
        const total = [...fixed, ...queue.filter((r) => !r.time)].reduce(
          (sum, r) => sum + lengthOf(r),
          0,
        );
        budget = Math.ceil(total / remaining.length);
      }
    }
    const { slots } = suggest(working, profile, target, now, rest, budget);
    for (const slot of slots) {
      const r = indexed.get(slot.id);
      if (!r) continue;
      if (!slot.time) {
        reasons.set(r.id, slot.reason);
        continue;
      }
      r.date = slot.date;
      r.time = slot.time;
      result.push(slot);
    }
  }
  for (const r of queue)
    if (!r.time)
      result.push({
        ...items.find((x) => x.id === r.id)!,
        time: "",
        reason: reasons.get(r.id) || "No slot",
      });
  return result;
}
