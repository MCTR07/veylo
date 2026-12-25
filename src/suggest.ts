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
  dependencies?: number[];
  meeting?: boolean;
};
const pad = (x: number) => String(x).padStart(2, "0");
const clock = (x: number) => pad(Math.floor(x / 60)) + ":" + pad(x % 60);
const minute = (t: string) =>
  Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export function capture(raw: string, today: string) {
  let deadline = "";
  let date = today,
    time = "",
    priority = 2,
    minutes = 30;
  const title = raw
    .trim()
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
export function suggest(
  items: Task[],
  profile: any,
  day: string,
  now: Date,
  rest = 5,
) {
  const weekday = new Date(day + "T12:00").getDay();
  const work = (profile.days || [1, 2, 3, 4, 5]).includes(weekday);
  const from = profile.start || "09:00",
    until = profile.end || "17:00";
  const start = when(day, from),
    end = when(shiftDay(day, minute(until) < minute(from) ? 1 : 0), until);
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
    .sort(
      (a, b) =>
        (a.deadline || "9999").localeCompare(b.deadline || "9999") ||
        a.priority - b.priority,
    );
  const slots: (Task & { reason?: string })[] = [];
  function find(min: number, duration: number) {
    let at = min;
    for (const [a, b] of occupied.sort((a, b) => a[0] - b[0])) {
      if (at + duration + rest <= a) break;
      if (at < b + rest) at = b + rest;
    }
    return at;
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
    const earliest = (r.dependencies || []).reduce(
      (min, id) =>
        Math.max(min, complete.has(id) ? min : fixed.get(id)! + rest),
      floor,
    );
    const at = find(earliest, lengthOf(r)),
      finish = at + lengthOf(r);
    const late = r.deadline && finish > when(shiftDay(r.deadline, 1), "00:00");
    if (!work || finish > end || late) {
      slots.push({
        ...r,
        time: "",
        reason: late ? "Deadline at risk" : "No slot",
      });
      continue;
    }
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
    capacity: work ? Math.max(0, end - start) : 0,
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
  for (let i = 0; i < count; i++) {
    const target = shiftDay(day, i);
    for (const r of queue) if (!r.time && r.date < target) r.date = target;
    const { slots } = suggest(working, profile, target, now, rest);
    for (const slot of slots) {
      const r = queue.find((x) => x.id === slot.id);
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
