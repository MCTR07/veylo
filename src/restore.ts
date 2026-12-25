type Doc = Record<string, any>;
const object = (x: any) => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: any, max = 2000) => typeof x === "string" && x.length <= max;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid or incompatible workspace backup.");
}
function structural(value: any, depth = 0) {
  check(depth < 18);
  if (!value || typeof value !== "object") return;
  for (const [k, v] of Object.entries(value)) {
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
    p.sidebar, p.customProfessions,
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
        g.id &&
        text(g.name) &&
        g.name.trim() &&
        !groups.has(g.id),
    );
    for (const k of ["keywords", "tags", "color"])
      check(g[k] == null || text(g[k]));
    groups.add(g.id);
  }
  for (const r of b.items) {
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
    ])
      check(r[k] == null || text(r[k], 100000));
    for (const k of ["steps", "revisions", "comments", "dependencies"])
      check(r[k] === undefined || Array.isArray(r[k]));
    for (const k of b.fields)
      check(
        r[k] == null || ["string", "number", "boolean"].includes(typeof r[k]),
      );
    for (const step of r.steps || []) check(object(step) && text(step.title));
    for (const note of r.comments || []) check(object(note) && text(note.body));
    for (const entry of r.revisions || [])
      check(object(entry) && text(entry.title));
    for (const dep of r.dependencies || []) check(Number.isSafeInteger(dep));
    ids.add(r.id);
  }
  for (const list of [
    p.layouts,
    b.sessions,
    b.goals,
    b.recovered,
    b.legacyGroups,
    b.syncHistory,
  ])
    if (list !== undefined) check(Array.isArray(list) && list.every(object));
  for (const layout of p.layouts || [])
    check(
      text(layout.name) &&
        Array.isArray(layout.widgets) &&
        layout.widgets.every((v: any) => text(v)),
    );
  for (const data of [b.journal, b.reviews, p.labels, b.titles])
    if (data)
      check(object(data) && Object.values(data).every((x) => text(x, 100000)));
  check(new TextEncoder().encode(JSON.stringify(b)).length <= 1_750_000);
  b.example = !!current.example && !!b.example;
  // Importing a file must never redirect sign-in to a different client.
  if (current.profile?.teamsId) b.profile.teamsId = current.profile.teamsId;
  else delete b.profile.teamsId;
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
