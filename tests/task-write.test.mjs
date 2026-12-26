import test from "node:test";
import assert from "node:assert/strict";
import { taskEdits, reviewTaskWrite, taskScope } from "../src/taskWrite.ts";
import { taskWriteEnabled } from "../lib/environment.js";

const google = "Google Tasks",
  todo = "Microsoft To Do",
  planner = "Planner";
const before = {
  title: "Original",
  date: "2026-12-20",
  deadline: "",
  status: 0,
};
const local = (service = google) => ({
  id: 21,
  type: "Task",
  sourceTask: { ...before },
  sourceKey: service + ":key",
  title: "Reviewed",
  date: "2026-12-21",
  deadline: "2026-12-26",
  status: 3,
  notes: "Private",
  owner: "Me",
});
const original = () => ({
  id: "key",
  title: "Original",
  etag: '"v1"',
  status: "needsAction",
  due: "2026-12-20T00:00:00Z",
});
const read = (row, signal = new AbortController().signal) =>
  reviewTaskWrite(
    row.sourceKey.split(":")[0],
    row,
    [row],
    "temporary",
    signal,
    "2026-12-27",
  );
function provider(t, patch = () => {}, task = original()) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const address = String(url);
    calls.push({ address, ...options });
    const { method = "GET" } = options;
    if (method === "PATCH") {
      const result = patch(task, options);
      if (result instanceof Response) return result;
      return new Response(null, { status: 204 });
    }
    if (address.endsWith("/@me/lists") || address.endsWith("/todo/lists"))
      return Response.json({ items: [{ id: "l-1", title: "Personal" }] });
    if (address.endsWith("/tasks/key")) return Response.json(task);
    return Response.json({ items: Array.isArray(task) ? task : [task] });
  });
  return calls;
}
test("task writes require a separate staging flag, verified non-live target and task-only consent", () => {
  const env = {
    VITE_SUPABASE_URL: "https://veylotest.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    VITE_TASK_WRITE: "enabled",
  };
  assert.equal(taskWriteEnabled(env), true);
  assert.equal(taskWriteEnabled({ ...env, VERCEL_ENV: "production" }), false);
  assert.equal(taskWriteEnabled({ ...env, VITE_TASK_WRITE: "" }), false);
  assert.equal(taskWriteEnabled({ ...env, VITE_SUPABASE_URL: "" }), false);
  assert.equal(taskScope(google), "tasks");
  assert.equal(taskScope(planner), "Tasks.ReadWrite");
  assert.equal(taskScope(todo), "Tasks.ReadWrite");
  assert.throws(() => taskScope("Gmail"));
});
test("only supported changed fields from linked tasks can leave the planner", () => {
  const row = local();
  assert.deepEqual(
    taskEdits(google, row).map((e) => e.field),
    ["title", "date", "deadline", "status"],
  );
  for (const extra of [
    { sourceTask: undefined },
    { archived: true },
    { title: "New\nname" },
    { sourceKey: "Google Tasks:.." },
    { sourceKey: "Google Tasks:..%2Fdelete" },
    { type: "Ticket" },
    { repeat: "Weekly" },
    { locked: true },
    { example: true },
    { sourceKey: "Planner:key" },
  ])
    assert.deepEqual(taskEdits(google, { ...row, ...extra }), []);
  assert.deepEqual(taskEdits(google, { ...row, ...before }), []);
  assert.deepEqual(
    taskEdits(todo, local(todo)).map((e) => e.field),
    ["title", "status"],
  );
});
test("review reads a fresh list, limits the confirmed patch and verifies the new version once", async (t) => {
  const calls = provider(t, (task, options) => {
    Object.assign(task, JSON.parse(options.body), { etag: '"v2"' });
  });
  const row = local();
  const review = await read(row);
  assert.equal(review.collection, "Personal");
  assert.ok(!calls.some((c) => c.method === "PATCH"));
  const result = await review.send(["title"], [row]);
  assert.deepEqual(result, { ...before, title: "Reviewed" });
  const writes = calls.filter((c) => c.method === "PATCH");
  assert.equal(writes.length, 1);
  assert.equal(
    writes[0].address,
    "https://tasks.googleapis.com/tasks/v1/lists/l-1/tasks/key",
  );
  assert.equal(writes[0].headers["If-Match"], '"v1"');
  assert.deepEqual(JSON.parse(writes[0].body), { title: "Reviewed" });
  assert.ok(
    calls.every(
      (c) =>
        c.redirect === "error" &&
        c.credentials === "omit" &&
        c.headers.Authorization === "Bearer temporary",
    ),
  );
  await assert.rejects(review.send(["title"], [row]));
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 1);
  assert.ok(!JSON.stringify(review).includes("temporary"));
});
test("Google date, deadline and completion remain independent", async (t) => {
  const calls = provider(t, (task, options) =>
    Object.assign(task, JSON.parse(options.body), { etag: '"v2"' }),
  );
  const row = local();
  const result = await (
    await read(row)
  ).send(["date", "deadline", "status"], [row]);
  assert.deepEqual(result, {
    ...before,
    date: row.date,
    deadline: row.deadline,
    status: 3,
  });
  assert.deepEqual(JSON.parse(calls.find((c) => c.method === "PATCH").body), {
    due: "2026-12-21T00:00:00.000Z",
    deadline: { date: { year: 2026, month: 12, day: 26 } },
    status: "completed",
  });
});
test("stale, missing, ambiguous and externally assigned identities cannot be sent", async (t) => {
  const task = original();
  const calls = provider(t, undefined, task);
  const row = local();
  for (const extra of [
    { deleted: true },
    { title: "Other" },
    { etag: null },
    { etag: "bad\r\n" },
    { assignmentInfo: {} },
    { id: "wrong" },
  ]) {
    Object.assign(task, extra);
    await assert.rejects(read(row));
    for (const k of Object.keys(extra)) delete task[k];
    Object.assign(task, original());
  }
  await assert.rejects(
    reviewTaskWrite(
      google,
      row,
      [row, { ...row, id: 22 }],
      "temporary",
      new AbortController().signal,
      "2026-12-27",
    ),
  );
  const a = await read(row);
  await assert.rejects(a.send(["notes"], [row]));
  const b = await read(row);
  await assert.rejects(
    b.send(["title"], [{ ...row, title: "Updated since review" }]),
  );
  const c = await read(row);
  task.etag = '"v2"';
  await assert.rejects(c.send(["title"], [row]));
  assert.ok(!calls.some((c) => c.method === "PATCH"));
});
test("duplicate remote task IDs stop write preparation", async (t) => {
  provider(t, undefined, [original(), original()]);
  await assert.rejects(read(local()));
});
for (const service of [todo, planner])
  test(
    service + " uses the signed-in graph and task-specific version",
    async (t) => {
      const task = {
        id: "key",
        title: "Original",
        "@odata.etag": 'W/"abc"',
        status: "notStarted",
        percentComplete: 0,
        dueDateTime:
          service === todo
            ? { dateTime: "2026-12-20T14:00:00" }
            : "2026-12-20T14:00:00Z",
      };
      const calls = provider(
        t,
        (task, options) =>
          Object.assign(task, JSON.parse(options.body), {
            "@odata.etag": 'W/"def"',
          }),
        task,
      );
      const row = local(service);
      row.sourceTask.deadline = before.date;
      const review = await read(row);
      const result = await review.send(["status"], [row]);
      assert.equal(result.status, 3);
      const write = calls.find((c) => c.method === "PATCH");
      assert.equal(
        write.address,
        "https://graph.microsoft.com/v1.0/" +
          (service === todo
            ? "me/todo/lists/l-1/tasks/key"
            : "planner/tasks/key"),
      );
      assert.deepEqual(
        JSON.parse(write.body),
        service === todo ? { status: "completed" } : { percentComplete: 100 },
      );
      assert.equal(write.headers["If-Match"], 'W/"abc"');
    },
  );
for (const status of [401, 403, 409, 412, 429, 503, 0, 200])
  test("no blind write retry or assumed success after " + status, async (t) => {
    const calls = provider(t, () => {
      if (!status) throw Error("offline");
      return new Response(null, { status });
    });
    const row = local();
    const review = await read(row);
    await assert.rejects(review.send(["title"], [row]));
    await assert.rejects(review.send(["title"], [row]));
    assert.equal(calls.filter((c) => c.method === "PATCH").length, 1);
  });

test("cancellation, changed list and review expiration stop before a write", async (t) => {
  const calls = provider(t);
  const row = local();
  const ctl = new AbortController();
  const cancelled = await read(row, ctl.signal);
  ctl.abort();
  await assert.rejects(cancelled.send(["title"], [row]));
  const expires = await read(row);
  t.mock.method(Date, "now", () => expires.expires);
  await assert.rejects(expires.send(["date"], [row]));
  const changed = await read(row);
  await assert.rejects(changed.send(["title"], []));
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 0);
});
test("cancelling between the version check and update protects the provider", async (t) => {
  const ctl = new AbortController();
  const row = local();
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (options.method === "PATCH") writes++;
    if (String(url).endsWith("/@me/lists"))
      return Response.json({ items: [{ id: "l", title: "Test" }] });
    if (String(url).endsWith("/tasks/key")) {
      ctl.abort();
      return Response.json(original());
    }
    return Response.json({ items: [original()] });
  });
  const check = await read(row, ctl.signal);
  await assert.rejects(check.send(["title"], [row]));
  assert.equal(writes, 0);
});
test("reopening a completed Google task leaves local workflow details private", async (t) => {
  const completed = { ...original(), status: "completed" };
  const calls = provider(
    t,
    (task, opt) =>
      Object.assign(task, JSON.parse(opt.body), { etag: '"updated"' }),
    completed,
  );
  const row = local();
  row.sourceTask.status = 3;
  row.status = 1;
  const review = await read(row);
  const result = await review.send(["status"], [row]);
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(calls.find((c) => c.method === "PATCH").body), {
    status: "needsAction",
  });
  assert.equal(row.status, 1);
});
test("a mid-review local edit invalidates an approved payload during preflight", async (t) => {
  const row = local();
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (options.method === "PATCH") writes++;
    if (String(url).endsWith("/@me/lists"))
      return Response.json({ items: [{ id: "l", title: "Test" }] });
    if (String(url).endsWith("/tasks/key")) {
      row.title = "Edited during preflight";
      return Response.json(original());
    }
    return Response.json({ items: [original()] });
  });
  await assert.rejects((await read(row)).send(["title"], [row]));
  assert.equal(writes, 0);
});
