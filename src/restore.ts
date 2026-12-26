import { retentionChoices } from "./retention.ts";
import { rememberFilter } from "./premium.ts";
type Doc = Record<string, any>;
const object = (x: any) => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: any, max = 2000) => typeof x === "string" && x.length <= max;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid or incompatible workspace backup.");
}
// PostgreSQL's jsonb::text writes a space after each structural comma
// and colon, and prints exponents in plain decimal notation. Count these
// bytes as well as the UTF-8 bytes of the actual workspace being saved.
export function storedSize(doc: Doc) {
  let extra = 0;
  const compact = JSON.stringify(doc, (_, v) => {
    if (v && typeof v === "object") {
      const list = Array.isArray(v);
      const n = list ? v.length : Object.keys(v).length;
      extra += Math.max(0, n - 1) + (list ? 0 : n);
    } else if (typeof v === "number") {
      check(Number.isFinite(v));
      const absolute = String(Math.abs(v));
      const [mantissa, power] = absolute.split("e");
      if (power) {
        const digits = mantissa.replace(".", "").length;
        const exponent = Number(power);
        const width = exponent < 0 ? 1 - exponent + digits : exponent + 1;
        extra += width - absolute.length;
      }
    }
    return v;
  });
  return new TextEncoder().encode(compact).length + extra;
}
const invalidUnicode = /[\u0000\ud800-\udfff]/u;
function structural(value: any, depth = 0) {
  check(depth < 18);
  if (typeof value === "string") check(!invalidUnicode.test(value));
  if (!value || typeof value !== "object") return;
  for (const [k, v] of Object.entries(value)) {
    check(!invalidUnicode.test(k));
    check(
      ![
        "__proto__",
        "constructor",
        "prototype",
        "access_token",
        "refresh_token",
        "is_admin",
        "role",
        "plan",
      ].includes(k),
    );
    structural(v, depth + 1);
  }
}
export function restore(raw: string, current: Doc) {
  check(new TextEncoder().encode(raw).length <= 2_000_000);
  const b = JSON.parse(raw);
  structural(b);
  check(
    object(b) &&
      b.v4 === true &&
      object(b.profile) &&
      object(b.titles) &&
      object(b.sizes),
  );
  check(
    text(b.name) &&
      text(b.prefix) &&
      Number.isSafeInteger(b.counter) &&
      b.counter > 0,
  );
  const p = b.profile;
  if (b.retentionDays !== undefined)
    check(retentionChoices.includes(b.retentionDays));
  if (b.importDays !== undefined)
    check(
      object(b.importDays) &&
        Object.entries(b.importDays).every(
          ([s, d]) =>
            ["Google Calendar", "Outlook Calendar"].includes(s) &&
            typeof d === "number" &&
            [7, 14, 30, 60, 90].includes(d),
        ),
    );
  if (b.gradeScale !== undefined)
    check(
      Number.isFinite(b.gradeScale) && b.gradeScale >= 1 && b.gradeScale <= 100,
    );
  if (b.gradeWeight !== undefined) check(typeof b.gradeWeight === "boolean");
  if (b.observations !== undefined) {
    check(Array.isArray(b.observations) && b.observations.length <= 90);
    for (const row of b.observations)
      check(
        object(row) &&
          text(row.date, 10) &&
          /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
          ["complete", "scheduled", "overdue"].every(
            (k) => Number.isSafeInteger(row[k]) && row[k] >= 0,
          ) &&
          row.complete + row.overdue <= row.scheduled,
      );
  }
  if (b.noticeHistory !== undefined) {
    check(Array.isArray(b.noticeHistory) && b.noticeHistory.length <= 100);
    for (const row of b.noticeHistory)
      check(
        object(row) &&
          text(row.id, 110) &&
          Number.isSafeInteger(row.at) &&
          ["Read", "Unread", "Snoozed"].includes(row.action),
      );
  }
  if (b.snooze !== undefined)
    check(
      object(b.snooze) && Object.values(b.snooze).every(Number.isSafeInteger),
    );
  if (b.accent) check(/^#[0-9a-f]{6}$/i.test(b.accent));
  for (const k of [
    "profession",
    "birthday",
    "workspaceLabel",
    "start",
    "end",
    "timezone",
    "density",
    "phone",
  ])
    if (p[k] != null) check(text(p[k]));
  if (b.alerts !== undefined) {
    check(object(b.alerts));
    for (const k of ["desktop", "deadline", "meeting", "ticket", "task"])
      if (b.alerts[k] != null) check(typeof b.alerts[k] === "boolean");
    for (const k of ["start", "end"])
      if (b.alerts[k]) check(/^([01]\d|2[0-3]):[0-5]\d$/.test(b.alerts[k]));
    // Notification consent cannot be granted by a file.
    b.alerts.desktop = !!current.alerts?.desktop && !!b.alerts.desktop;
  }
  if (b.savedFilters !== undefined) {
    check(Array.isArray(b.savedFilters) && b.savedFilters.length <= 24);
    b.savedFilters = b.savedFilters.reduce((list: Doc[], entry: Doc) => {
      check(object(entry) && text(entry.name, 48) && object(entry.rules));
      return rememberFilter(list, entry.name, entry.rules);
    }, []);
  }
  if (b.options !== undefined)
    check(
      object(b.options) &&
        Object.values(b.options).every(
          (v) => Array.isArray(v) && v.every((x) => text(x)),
        ),
    );
  if (b.types !== undefined)
    check(object(b.types) && Object.values(b.types).every((x) => text(x)));
  if (b.pinnedField != null) check(text(b.pinnedField));
  const widths = (sizes: any) =>
    object(sizes) &&
    Object.values(sizes).every(
      (x) =>
        Number.isFinite(+String(x)) && +String(x) >= 0 && +String(x) <= 10000,
    );
  check(widths(b.sizes));
  if (b.layouts !== undefined) {
    check(Array.isArray(b.layouts));
    for (const l of b.layouts)
      check(
        object(l) &&
          text(l.name) &&
          Array.isArray(l.order) &&
          l.order.every((k: any) => text(k)) &&
          (!l.hidden ||
            (Array.isArray(l.hidden) && l.hidden.every((k: any) => text(k)))) &&
          widths(l.sizes),
      );
  }
  check(
    text(p.name, 50) &&
      p.name.trim() &&
      ["system", "dark", "light"].includes(p.theme),
  );
  check(
    Array.isArray(p.days) &&
      p.days.every((d: any) => Number.isInteger(d) && d >= 0 && d <= 6),
  );
  check(
    !p.photo ||
      (text(p.photo, 100000) &&
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(p.photo)),
  );
  for (const list of [
    b.fields,
    b.hidden,
    b.order,
    p.additionalRoles,
    p.modules,
    p.widgets,
    b.seen,
    p.sidebar,
    p.customProfessions,
  ]) {
    if (list !== undefined)
      check(Array.isArray(list) && list.every((x: any) => text(x)));
  }
  check(
    Array.isArray(b.fields) &&
      b.fields.every(
        (k: string) =>
          /^(status|priority|owner|date|tags|custom[\da-f-]+)$/.test(k) &&
          text(b.titles[k]),
      ),
  );
  check(Array.isArray(b.groups) && b.groups.length && Array.isArray(b.items));
  const ids = new Set<number>(),
    groups = new Set<string>();
  for (const g of b.groups) {
    check(
      object(g) &&
        text(g.id) &&
        g.id.trim() &&
        text(g.name) &&
        g.name.trim() &&
        !groups.has(g.id),
    );
    for (const k of ["keywords", "tags", "color"])
      check(g[k] == null || text(g[k]));
    groups.add(g.id);
  }
  for (const r of b.items) {
    if (r.archived !== undefined) check(typeof r.archived === "boolean");
    if (r.archivedAt !== undefined)
      check(Number.isSafeInteger(r.archivedAt) && r.archivedAt > 0);
    check(
      object(r) &&
        Number.isSafeInteger(r.id) &&
        r.id > 0 &&
        r.id < b.counter &&
        !ids.has(r.id) &&
        groups.has(r.group),
    );
    check(
      text(r.title) &&
        r.title.trim() &&
        [0, 1, 2, 3].includes(r.status) &&
        [0, 1, 2, 3].includes(r.priority),
    );
    for (const k of [
      "notes",
      "owner",
      "tags",
      "type",
      "date",
      "time",
      "module",
      "sourceKey",
      "reference",
      "repeat",
      "sub",
      "space",
      "calendar",
      "organizer",
      "series",
      "attachmentKey",
      "requestKind",
      "internal",
      "term",
      "deadline",
      "sla",
    ])
      check(r[k] == null || text(r[k], 100000));
    for (const k of ["steps", "revisions", "comments", "dependencies"])
      check(r[k] === undefined || Array.isArray(r[k]));
    for (const k of b.fields)
      check(
        r[k] == null || ["string", "number", "boolean"].includes(typeof r[k]),
      );
    if (r.details !== undefined)
      check(
        object(r.details) &&
          Object.values(r.details).every((x) => text(x, 10000)),
      );
    if (r.checks !== undefined)
      check(Array.isArray(r.checks) && r.checks.every((d: any) => text(d, 10)));
    if (r.billingEntry !== undefined)
      check(Number.isSafeInteger(r.billingEntry) && r.billingEntry > 0);
    if (r.decisions !== undefined)
      check(
        Array.isArray(r.decisions) &&
          r.decisions.length <= 50 &&
          r.decisions.every(
            (d: any) =>
              object(d) &&
              text(d.by, 500) &&
              text(d.reason, 500) &&
              Number.isSafeInteger(d.at) &&
              ["Approved", "Declined", "Needs changes"].includes(d.outcome),
          ),
      );
    for (const step of r.steps || []) check(object(step) && text(step.title));
    for (const note of r.comments || []) check(object(note) && text(note.body));
    for (const entry of r.revisions || [])
      check(object(entry) && text(entry.title));
    for (const dep of r.dependencies || []) check(Number.isSafeInteger(dep));
    ids.add(r.id);
  }
  for (const row of b.items)
    for (const dep of row.dependencies || [])
      check(dep !== row.id && ids.has(dep));
  for (const list of [
    p.layouts,
    b.sessions,
    b.goals,
    b.recovered,
    b.legacyGroups,
    b.syncHistory,
  ])
    if (list !== undefined) check(Array.isArray(list) && list.every(object));
  for (const session of b.sessions || [])
    check(
      text(session.date) &&
        Number.isFinite(+String(session.minutes)) &&
        +session.minutes >= 0,
    );
  for (const goal of b.goals || []) check(text(goal.title));
  for (const item of b.syncHistory || [])
    check(
      text(item.source) &&
        Number.isSafeInteger(item.added) &&
        Number.isSafeInteger(item.changed),
    );
  for (const layout of p.layouts || [])
    check(
      text(layout.name) &&
        Array.isArray(layout.widgets) &&
        layout.widgets.every((v: any) => text(v)),
    );
  for (const data of [b.journal, b.reviews, p.labels, b.titles])
    if (data)
      check(object(data) && Object.values(data).every((x) => text(x, 100000)));
  b.example = !!current.example && !!b.example;
  // Importing a file must never redirect sign-in to a different client.
  if (current.profile?.teamsId) b.profile.teamsId = current.profile.teamsId;
  else delete b.profile.teamsId;
  check(storedSize(b) <= 2_000_000);
  return b;
}
const eq = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
function merge(base: any, local: any, remote: any): any {
  if (eq(local, remote) || eq(base, remote)) return local;
  if (eq(base, local)) return remote;
  if ([base, local, remote].every(object)) {
    const result: Doc = {};
    for (const k of new Set([
      ...Object.keys(base),
      ...Object.keys(local),
      ...Object.keys(remote),
    ])) {
      if (k === "__proto__") throw Error("Invalid key");
      const value = merge(base[k], local[k], remote[k]);
      if (value !== undefined) result[k] = value;
    }
    return result;
  }
  if (
    [base, local, remote].every(
      (x) => Array.isArray(x) && x.every((r) => object(r) && r.id != null),
    )
  ) {
    const order = merge(
      ...([base, local, remote].map((rows) => rows.map((x: Doc) => x.id)) as [
        any,
        any,
        any,
      ]),
    );
    const maps = [base, local, remote].map(
      (list) => new Map(list.map((r: Doc) => [r.id, r])),
    );
    const result = new Map();
    for (const id of new Set(maps.flatMap((m) => [...m.keys()]))) {
      result.set(id, merge(maps[0].get(id), maps[1].get(id), maps[2].get(id)));
    }
    return order.map((id: any) => result.get(id));
  }
  throw Error("Edit conflict. Review both copies.");
}
export function reconcile(base: Doc, device: Doc, cloud: Doc) {
  const result = merge(base, device, cloud);
  return restore(JSON.stringify(result), {
    ...device,
    example: !!cloud.example && !!device.example,
  });
}
