import {
  changesToTask,
  type TaskSnapshot,
  type TaskChoice,
  type TaskChange,
} from "./taskRefresh.ts";
import ICAL from "ical.js";
export type Draft = {
  title: string;
  date: string;
  time?: string;
  sourceKey?: string;
  minutes?: number;
  notes?: string;
  priority?: number;
  status?: number;
  type?: string;
  organizer?: string;
  calendar?: string;
  meeting?: boolean;
  cancelled?: boolean;
  deadline?: string;
  sourceTask?: TaskSnapshot;
};
export function localDay(d: Date) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((x) => String(x).padStart(2, "0"))
    .join("-");
}
export function validDay(d: string) {
  return /^\d{4}-\d\d-\d\d$/.test(d) && localDay(new Date(d + "T12:00")) === d;
}
export function clean(rows: Draft[], existing: Draft[]) {
  const keys = new Set(existing.map(key));
  function key(r: Draft) {
    return (
      r.sourceKey || JSON.stringify([r.title.trim(), r.date, r.time || ""])
    );
  }
  if (rows.length > 1000) throw Error("Import up to 1,000 rows at once.");
  return rows.filter((r) => {
    if (
      (r.notes?.length || 0) > 20000 ||
      !r.title.trim() ||
      r.title.length > 2000 ||
      !validDay(r.date) ||
      (r.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))
    )
      throw Error("Check titles, dates and times before importing.");
    if (keys.has(key(r))) return false;
    keys.add(key(r));
    return true;
  });
}
export function append(n: any, rows: Draft[]) {
  for (const r of clean(rows, n.items))
    n.items.push({
      owner: "Me",
      type: "Task",
      status: 0,
      priority: 2,
      group: n.groups[0].id,
      ...r,
      id: n.counter++,
    });
}
export function csv(rows: Draft[]) {
  return (
    "\ufeffTitle,Date,Time,Type,Notes,Priority,Status\r\n" +
    rows
      .map((r) =>
        [r.title, r.date, r.time, r.type, r.notes, r.priority, r.status]
          .map((x) => {
            const s = String(x ?? "");
            return (
              '"' +
              (/^\s*[=+@-]/.test(s) ? "'" : "") +
              s.replaceAll('"', '""') +
              '"'
            );
          })
          .join(","),
      )
      .join("\r\n")
  );
}
export function readCSV(text: string, today: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    quoted = false,
    cell = "";
  const s = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quoted && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(cell);
      cell = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw Error("Unclosed CSV quote.");
  const headers = rows.shift()?.map((h) => h.trim().toLowerCase()) || [];
  if (!headers.some((h) => ["title", "task", "name"].includes(h)))
    throw Error("Include a Title column.");
  return rows.map((row) => {
    const get = (...names: string[]) =>
      row[headers.findIndex((h) => names.includes(h))] || "";
    const level = (s: string, list: string[], fallback: number) =>
      /^[0-3]$/.test(s)
        ? Number(s)
        : list.includes(s)
          ? list.indexOf(s)
          : fallback;
    return {
      title: get("task", "name", "title"),
      date: get("date", "due date") || today,
      time: get("time"),
      notes: get("notes"),
      type: get("type") === "Ticket" ? "Ticket" : "Task",
      priority: level(
        get("priority"),
        ["Critical", "High", "Medium", "Low"],
        2,
      ),
      status: level(
        get("status"),
        ["To do", "In progress", "Review", "Done"],
        0,
      ),
    };
  });
}
function fold(line: string) {
  let result = "",
    bytes = 0;
  for (const c of line) {
    const size = new TextEncoder().encode(c).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += c;
    bytes += size;
  }
  return result;
}
export function ics(rows: (Draft & { id: number })[], namespace: string) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Veylo//Planner//EN",
    ...rows
      .filter((r) => validDay(r.date))
      .flatMap((r) => [
        "BEGIN:VEVENT",
        "UID:" + namespace + "-" + r.id + "@veylo",
        "DTSTAMP:" +
          new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
          "Z",
        (r.time ? "DTSTART:" : "DTSTART;VALUE=DATE:") +
          r.date.replaceAll("-", "") +
          (r.time && /^\d\d:\d\d$/.test(r.time)
            ? "T" + r.time.replace(":", "") + "00"
            : ""),
        ...(r.time &&
        r.minutes &&
        Number.isInteger(+r.minutes) &&
        +r.minutes > 0
          ? ["DURATION:PT" + Number(r.minutes) + "M"]
          : []),
        ...(r.notes
          ? [
              "DESCRIPTION:" +
                r.notes
                  .replace(/([\\,;])/g, "\\$1")
                  .replace(/\r\n?|\n/g, "\\n"),
            ]
          : []),
        "SUMMARY:" +
          r.title.replace(/([\\,;])/g, "\\$1").replace(/\r\n?|\n/g, "\\n"),
        "END:VEVENT",
      ]),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}

// IANA zones absent from a file's VTIMEZONE are resolved at each occurrence,
// so a 9 AM meeting stays at 9 AM across daylight-saving transitions.
function instant(t: InstanceType<typeof ICAL.Time>, zone: string) {
  if (!zone || t.isDate || t.zone.tzid !== "floating") return t.toJSDate();
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const requested = Date.UTC(
    t.year,
    t.month - 1,
    t.day,
    t.hour,
    t.minute,
    t.second,
  );
  let utc = requested;
  for (let i = 0; i < 4; i++) {
    const fields = Object.fromEntries(
      fmt.formatToParts(utc).map((p) => [p.type, +p.value]),
    );
    const delta =
      requested -
      Date.UTC(
        fields.year,
        fields.month - 1,
        fields.day,
        fields.hour,
        fields.minute,
        fields.second,
      );
    if (!delta) return new Date(utc);
    utc += delta;
  }
  throw Error("Nonexistent calendar time.");
}
export function readICS(text: string): Draft[] {
  const body = text.replace(/\r?\n[ \t]/g, "");
  for (const [, year, month, day] of body.matchAll(
    /^DT(?:START|END)[^:\r\n]*:(\d{4})(\d\d)(\d\d)/gim,
  ))
    if (!validDay([year, month, day].join("-")))
      throw Error("Invalid event date.");
  if (
    /^(?:RRULE|EXRULE):.*(?:FREQ=(?:SECONDLY|MINUTELY|HOURLY)|BY(?:HOUR|MINUTE|SECOND)=|INTERVAL=0\b)/im.test(
      body,
    )
  )
    throw Error("Export lower-frequency calendar events.");
  const calendar = new ICAL.Component(ICAL.parse(body.trim()));
  if (calendar.name !== "vcalendar") throw Error("Expected a calendar.");
  const events = calendar.getAllSubcomponents("vevent");
  const rows: Draft[] = [];
  if (events.length > 1000) throw Error("More than 1,000 events.");
  for (const comp of events) {
    if (
      comp.hasProperty("recurrence-id") ||
      comp.getFirstPropertyValue("status") === "CANCELLED"
    )
      continue;
    const event = new ICAL.Event(comp);
    const zone = String(
      comp.getFirstProperty("dtstart")?.getParameter("tzid") || "",
    );
    const iterator = event.iterator();
    const recurring = event.isRecurring();
    const start = instant(event.startDate, zone);
    const limit = new Date(start);
    limit.setFullYear(start.getFullYear() + 1);
    for (let i = 0; i <= 1000; i++) {
      const next = iterator.next();
      if (!next) break;
      const info = event.getOccurrenceDetails(next);
      const time = instant(info.startDate, zone);
      if (
        time >= limit &&
        recurring &&
        !event.isRecurrenceException() &&
        !/(?:COUNT|UNTIL)=/i.test(String(comp.getFirstPropertyValue("rrule")))
      )
        break;
      if (rows.length >= 1000 || i === 1000)
        throw Error("More than 1,000 occurrences.");
      if (info.item.component.getFirstPropertyValue("status") === "CANCELLED")
        continue;
      const minutes = Math.round(
        (instant(info.endDate, zone).valueOf() - time.valueOf()) / 60000,
      );
      rows.push({
        title: info.item.summary || event.summary || "",
        date: localDay(time),
        time: info.startDate.isDate ? "" : time.toTimeString().slice(0, 5),
        notes: info.item.description || "",
        calendar: "ICS",
        meeting: true,
        ...(!info.startDate.isDate && minutes > 0 ? { minutes } : {}),
        sourceKey: event.uid
          ? "ics:" + event.uid + (recurring ? "@" + next.toString() : "")
          : undefined,
      });
      if (!recurring) break;
    }
  }
  if (!rows.length) throw Error("No calendar events found.");
  return rows;
}

export function reviewRows(rows: Draft[], existing: Draft[]) {
  const unique = clean(rows, []);
  const newRows = new Set(clean(unique, existing));
  const byKey = new Map<string, Draft>();
  const ambiguous = new Set<string>();
  const incoming = new Map<string, Draft>();
  for (const row of rows) {
    const key = row.sourceKey;
    if (!key) continue;
    const prior = incoming.get(key);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row))
      ambiguous.add(key);
    incoming.set(key, row);
  }
  for (const row of existing) {
    const key = row.sourceKey;
    if (!key || !incoming.has(key)) continue;
    if (byKey.has(key)) ambiguous.add(key);
    byKey.set(key, row);
  }
  const changes = new Map<string, Draft>();
  const taskChanges = new Map<string, TaskChange[]>();
  const list = unique.filter((r) => {
    if (r.sourceKey && ambiguous.has(r.sourceKey)) return false;
    const before = r.sourceKey && byKey.get(r.sourceKey);
    if (!before)
      return newRows.has(r) && !r.cancelled && r.sourceTask?.status !== 3;
    if ((before as any).archived) return false;
    if (r.sourceTask && !r.cancelled) {
      const fields = changesToTask(before, r.sourceTask);
      const prior = before.sourceTask;
      const next = r.sourceTask;
      const changed =
        prior &&
        (prior.date !== next.date ||
          prior.status !== next.status ||
          prior.title !== next.title ||
          prior.deadline !== next.deadline);
      if (!fields.length && !changed) return false;
      taskChanges.set(r.sourceKey!, fields);
      changes.set(r.sourceKey!, before);
      return true;
    }
    if (
      r.cancelled ||
      (
        [
          "title",
          "date",
          "time",
          "notes",
          "minutes",
          "organizer",
          "calendar",
        ] as const
      ).some((k) => r[k] !== undefined && (r[k] ?? "") !== (before[k] ?? ""))
    ) {
      changes.set(r.sourceKey!, before);
      return true;
    }
    return false;
  });
  return { list, changes, taskChanges, ambiguous };
}
export function acceptRows(
  board: any,
  rows: Draft[],
  source: string,
  decisions: ReadonlyMap<string, TaskChoice> = new Map(),
) {
  const { list, changes, taskChanges, ambiguous } = reviewRows(
    rows,
    board.items,
  );
  if (ambiguous.size)
    throw Error("Ambiguous source records. Review each linked task.");
  for (const fields of taskChanges.values()) {
    for (const delta of fields) {
      const decision = decisions.get(delta.key);
      if (delta.conflict && decision !== "local" && decision !== "provider")
        throw Error("Review conflicting fields before importing.");
    }
  }
  const additions = list.filter((r) => !changes.has(r.sourceKey || ""));
  append(board, additions);
  for (const r of list) {
    const existing = r.sourceKey && changes.get(r.sourceKey);
    if (!existing) continue;
    if (r.cancelled) Object.assign(existing, { archived: true });
    else if (r.sourceTask) {
      for (const delta of taskChanges.get(r.sourceKey!) || []) {
        if (!delta.conflict || decisions.get(delta.key) === "provider")
          Object.assign(existing, { [delta.field]: delta.after });
      }
      existing.sourceTask = structuredClone(r.sourceTask);
    } else
      for (const key of [
        "title",
        "date",
        "time",
        "notes",
        "minutes",
        "organizer",
        "calendar",
      ] as const) {
        if (r[key] !== undefined) Object.assign(existing, { [key]: r[key] });
      }
  }
  board.syncHistory = [
    { at: Date.now(), source, added: additions.length, changed: changes.size },
    ...(board.syncHistory || []),
  ].slice(0, 50);
}

export function archiveSource(board: any, source: string) {
  let count = 0;
  for (const row of board.items) {
    if (!row.archived && row.sourceKey?.startsWith(source + ":")) {
      row.archived = true;
      count++;
    }
  }
  if (count)
    board.syncHistory = [
      {
        at: Date.now(),
        source: source + " · Archive",
        added: 0,
        changed: count,
      },
      ...(board.syncHistory || []),
    ].slice(0, 50);
  return count;
}
