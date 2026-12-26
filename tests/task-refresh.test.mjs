import test from "node:test";
import assert from "node:assert/strict";
import { pull } from "../src/providers.ts";
import { reviewRows, acceptRows } from "../src/exchange.ts";
import { defaults } from "../src/dailyModel.ts";
import { restore } from "../src/restore.ts";

const google = "Google Tasks";
const today = "2026-12-26";
const refresh = (source = google, options = {}, lists) =>
  pull(
    source,
    "synthetic",
    new AbortController().signal,
    today,
    lists,
    options,
  );
const sample = {
  id: "a",
  status: "needsAction",
  title: "Read",
  due: "2026-12-30T00:00:00Z",
  deadline: { date: { year: 2027, month: 1, day: 4 } },
};
const fresh = () => ({
  ...structuredClone(defaults),
  v4: true,
  example: false,
  profile: { name: "Tester", theme: "system", days: [1] },
});
test("Google date filters follow all pages and chosen lists without mixing scheduled dates and deadlines", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.pathname.endsWith("/lists"))
      return Response.json({ items: [{ id: "list1", title: "Work" }] });
    seen.push(url);
    return Response.json(
      url.searchParams.has("pageToken")
        ? { items: [{ id: "b", deleted: true }] }
        : { items: [sample], nextPageToken: "page2" },
    );
  });
  const rows = await refresh(
    google,
    { changedSince: "2026-11-01" },
    async () => ["list1"],
  );
  assert.equal(seen.length, 2);
  for (const url of seen) {
    assert.equal(url.pathname, "/tasks/v1/lists/list1/tasks");
    for (const flag of ["showCompleted", "showDeleted", "showHidden"])
      assert.equal(url.searchParams.get(flag), "true");
    assert.equal(
      url.searchParams.get("updatedMin"),
      "2026-11-01T00:00:00.000Z",
    );
  }
  assert.equal(rows[0].deadline, "2027-01-04");
  assert.equal(rows[0].date, "2026-12-30");
  assert.equal(rows[1].cancelled, true);
  assert.equal(reviewRows(rows, []).list.length, 1);
  await assert.rejects(refresh(google, { changedSince: "2026-02-30" }));
});
test("provider refresh preserves local work and asks before changing a conflicting deadline", async (t) => {
  let task = sample;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ items: [task] }),
  );
  const b = fresh();
  acceptRows(b, await refresh(), google);
  const row = b.items[0];
  row.title = "My title";
  row.notes = "Private";
  row.deadline = "2027-01-05";
  row.priority = 0;
  assert.equal(reviewRows(await refresh(), b.items).list.length, 0);
  task = {
    ...sample,
    due: "2026-12-31T00:00:00Z",
    deadline: { date: { year: 2027, month: 1, day: 7 } },
  };
  const edits = await refresh();
  const fields = reviewRows(edits, b.items).taskChanges.get(row.sourceKey);
  assert.deepEqual(
    fields.filter((x) => x.conflict).map((x) => x.field),
    ["deadline"],
  );
  const decision = fields.find((x) => x.conflict);
  const before = structuredClone(b);
  assert.throws(() => acceptRows(b, edits, google), /review/i);
  assert.deepEqual(b, before);
  acceptRows(b, edits, google, new Map([[decision.key, "local"]]));
  assert.equal(row.deadline, "2027-01-05");
  assert.equal(row.date, "2026-12-31");
  assert.equal(row.title, "My title");
  assert.equal(row.notes, "Private");
  assert.equal(row.priority, 0);
  assert.equal(reviewRows(edits, b.items).list.length, 0);
  const saved = restore(JSON.stringify(b), b);
  assert.equal(reviewRows(edits, saved.items).list.length, 0);
  assert.ok(!JSON.stringify(b).includes("synthetic"));
  task = { ...task, deadline: {} };
  const clear = await refresh();
  const [field] = reviewRows(clear, b.items).taskChanges.get(row.sourceKey);
  acceptRows(b, clear, google, new Map([[field.key, "provider"]]));
  assert.equal(row.deadline, "");
  task = { ...task, deleted: true };
  const deleted = await refresh();
  assert.equal(row.archived, undefined);
  acceptRows(b, deleted, google);
  assert.equal(row.archived, true);
});
test("fresh imports skip completed tasks, linked To Do and Planner tasks accept completion and reopening", async (t) => {
  let provider, finished;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.pathname.endsWith("/lists"))
      return Response.json({ value: [{ id: "list" }] });
    return Response.json({
      value: [
        {
          id: "a",
          title: "Report",
          dueDateTime:
            provider === "Planner"
              ? "2027-01-02T10:00:00Z"
              : { dateTime: "2027-01-02T00:00:00", timeZone: "UTC" },
          ...(provider === "Planner"
            ? { percentComplete: finished ? 100 : 0 }
            : { status: finished ? "completed" : "notStarted" }),
        },
      ],
    });
  });
  for (provider of ["Microsoft To Do", "Planner"]) {
    const b = fresh();
    finished = false;
    acceptRows(b, await refresh(provider), provider);
    assert.equal(b.items[0].deadline, "2027-01-02");
    finished = true;
    const done = await refresh(provider);
    assert.deepEqual(reviewRows(done, []).list, []);
    acceptRows(b, done, provider);
    assert.equal(b.items[0].status, 3);
    finished = false;
    acceptRows(b, await refresh(provider), provider);
    assert.equal(b.items[0].status, 0);
  }
});
test("malformed task history and impossible deadlines are rejected instead of persisted", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      items: [
        { ...sample, deadline: { date: { year: 2027, month: 2, day: 29 } } },
      ],
    }),
  );
  await assert.rejects(refresh(), /date/i);
  const b = fresh();
  const invalid = {
    title: "Original",
    date: today,
    deadline: "2027-02-29",
    status: 0,
  };
  b.items.push({
    id: b.counter++,
    title: "Original",
    date: today,
    deadline: "",
    group: "inbox",
    status: 0,
    priority: 1,
    sourceKey: "Google Tasks:a",
    sourceTask: invalid,
  });
  assert.throws(() => restore(JSON.stringify(b), b), /invalid/i);
  invalid.deadline = "2027-02-28";
  assert.equal(
    restore(JSON.stringify(b), b).items[0].sourceTask.deadline,
    "2027-02-28",
  );
  invalid.other = "unexpected";
  assert.throws(() => restore(JSON.stringify(b), b), /invalid/i);
});

import { recordTransitions } from "../src/modules.ts";
test("duplicating a linked task detaches only the copy and a legacy duplicate blocks updates to both", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ items: [sample] }),
  );
  const b = fresh();
  acceptRows(b, await refresh(), google);
  const original = b.items[0];
  const copy = { ...original, id: b.counter++ };
  recordTransitions([original], [original, copy], 42);
  assert.equal(copy.sourceKey, undefined);
  assert.equal(copy.sourceTask, undefined);
  assert.equal(original.sourceKey, "Google Tasks:a");
  assert.equal(copy.title, original.title);
  b.items.push({ ...original, id: copy.id });
  const removal = [{ ...original, cancelled: true }];
  const review = reviewRows(removal, b.items);
  assert.equal(review.ambiguous.size, 1);
  assert.equal(review.list.length, 0);
  assert.throws(() => acceptRows(b, removal, google), /ambiguous/i);
  assert.ok(b.items.every((row) => !row.archived));
});
test("a new provider baseline survives a matching local edit and a subsequent provider revert", async (t) => {
  let source = sample;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ items: [source] }),
  );
  const b = fresh();
  acceptRows(b, await refresh(), google);
  b.items[0].title = "Independently agreed";
  source = { ...sample, title: b.items[0].title };
  const match = await refresh();
  assert.equal(reviewRows(match, b.items).list.length, 1);
  acceptRows(b, match, google);
  assert.equal(reviewRows(match, b.items).list.length, 0);
  source = sample;
  acceptRows(b, await refresh(), google);
  assert.equal(b.items[0].title, sample.title);
});
test("different payloads for the same provider task are never silently deduplicated", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      items: [sample, { ...sample, title: "Different record" }],
    }),
  );
  const rows = await refresh();
  assert.equal(reviewRows(rows, []).list.length, 0);
  assert.equal(reviewRows(rows, []).ambiguous.size, 1);
  assert.equal(reviewRows([rows[0], rows[0]], []).list.length, 1);
});
