import test from "node:test";
import assert from "node:assert/strict";
import { noticesDue, recordInsights } from "../src/premium.ts";
import {
  markRead,
  snoozeUntil,
  desktopBatch,
  deliverBatch,
} from "../src/notifications.ts";
import { restore } from "../src/restore.ts";
import { defaults } from "../src/dailyModel.ts";
process.env.TZ = "UTC";
const today = "2026-12-27",
  now = new Date(today + "T10:00Z"),
  hour = 3600000;
const item = (id, more = {}) => ({
  id,
  type: "Task",
  title: "Private task " + id,
  date: today,
  time: "09:45",
  status: 0,
  priority: 2,
  group: "inbox",
  ...more,
});
const create = (items) => ({
  items,
  alerts: { desktop: true, lead: 15 },
  seen: [],
  snooze: {},
});
test("scheduled days, deadlines and SLA minutes are independent and honor their own preferences", () => {
  const b = create([
    item(1, { date: "2026-12-25", deadline: today }),
    item(2, { date: "2026-12-30", deadline: today }),
    item(3, { type: "Ticket", date: "2026-12-28", sla: today + "T10:15" }),
    item(4, { meeting: true }),
    item(5, { type: "Ticket", date: "2026-12-28", sla: today + "T10:16" }),
  ]);
  const list = noticesDue(b, now);
  assert.deepEqual(
    list.map((x) => [x.r.id, x.kind]),
    [
      [1, "task"],
      [1, "deadline"],
      [2, "deadline"],
      [3, "ticket"],
      [4, "meeting"],
    ],
  );
  assert.equal(new Set(list.map((n) => n.id)).size, 5);
  b.alerts.deadline = false;
  assert.deepEqual(
    noticesDue(b, now).map((n) => n.r.id),
    [1, 3, 4],
  );
  b.alerts.ticket = false;
  b.alerts.meeting = false;
  assert.deepEqual(
    noticesDue(b, now).map((n) => n.r.id),
    [1],
  );
});
test("one event never creates duplicate reminders, even with a matching deadline", () => {
  const b = create([
    item(1, { deadline: today }),
    item(2, { type: "Ticket", sla: today + "T09:45" }),
    item(3, { status: 3 }),
    item(4, { archived: true }),
  ]);
  assert.deepEqual(
    noticesDue(b, now).map((n) => n.r.id),
    [1, 2],
  );
  b.alerts.deadline = false;
  assert.equal(noticesDue(b, now).length, 2);
});
test("mark all includes off-screen notices beyond one thousand and snoozing a read item reactivates it once", () => {
  const b = create(Array.from({ length: 1900 }, (_, i) => item(i + 1)));
  const notices = noticesDue(b, now);
  const saved = structuredClone(b);
  markRead(b, notices, true);
  recordInsights(saved, b, now);
  assert.equal(new Set(b.seen).size, 1900);
  assert.equal(b.noticeHistory.length, 100);
  assert.equal(desktopBatch(b, now, []).length, 0);
  const n = notices[0];
  snoozeUntil(b, n, now.valueOf() + hour);
  assert.equal(noticesDue(b, now).length, 1899);
  const batch = desktopBatch(b, new Date(+now + hour), [n.id]);
  assert.equal(batch.length, 1);
  assert.equal(desktopBatch(b, new Date(+now + hour), batch).length, 0);
  markRead(b, [n], true);
  assert.equal(desktopBatch(b, new Date(+now + hour), []).length, 0);
});
test("quiet hours, old events and notification permission prevent stale delivery", () => {
  const b = create([item(1), item(2, { date: "2026-12-24" })]);
  Object.assign(b.alerts, { start: "22:00", end: "11:00" });
  assert.deepEqual(desktopBatch(b, now, []), []);
  assert.equal(desktopBatch(b, new Date(+now + hour), []).length, 1);
  b.alerts.desktop = false;
  assert.deepEqual(desktopBatch(b, new Date(+now + hour), []), []);
});
test("failed deliveries can retry without duplicate simultaneous notifications or private text", async () => {
  const b = create([item(1)]);
  const data = new Map();
  const storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
  const key = "workspace.1";
  const args = { board: b, storage, key, now, active: () => true };
  let calls = 0;
  const show = async (title, options) => {
    calls++;
    assert.ok(!JSON.stringify([title, options]).includes("Private"));
  };
  await deliverBatch({
    ...args,
    show: async () => {
      throw Error("refused");
    },
  });
  assert.equal(data.size, 0);
  await Promise.all([
    deliverBatch({ ...args, show }),
    deliverBatch({ ...args, show }),
  ]);
  await deliverBatch({ ...args, show });
  assert.equal(calls, 1);
  await deliverBatch({ ...args, key: "workspace.2", show });
  assert.equal(calls, 2);
  await deliverBatch({
    ...args,
    key: "workspace.3",
    show,
    active: () => false,
  });
  assert.equal(calls, 2);
  assert.ok(!JSON.stringify([...data]).includes("Private"));
});
test("restore validates reminder lead time and cannot silently grant permission", () => {
  const board = {
    ...defaults,
    v4: true,
    example: false,
    profile: { name: "Test", theme: "system", days: [0] },
    counter: 2,
    ...create([item(1)]),
  };
  const safe = restore(JSON.stringify(board), { ...board, alerts: {} });
  assert.equal(safe.alerts.desktop, false);
  for (const lead of [-5, "60", 6000000])
    assert.throws(() =>
      restore(JSON.stringify({ ...board, alerts: { lead } }), board),
    );
});

test("a full tab store cannot cause a repeated notification every 30 seconds", async () => {
  const board = create([item(1)]);
  const storage = {
    getItem: () => null,
    setItem() {
      throw Error("quota");
    },
  };
  let shown = 0;
  const args = {
    board,
    storage,
    key: "full",
    now,
    active: () => true,
    show: async () => {
      shown++;
    },
  };
  await deliverBatch(args);
  await deliverBatch(args);
  assert.equal(shown, 1);
});
test("a distinct timed SLA and an untimed work day never generate spurious midnight alerts", () => {
  const b = create([
    item(1, { type: "Ticket", sla: today + "T10:15" }),
    item(2, { type: "Ticket", time: "", sla: today + "T10:15" }),
  ]);
  const before = noticesDue(b, new Date(today + "T09:59Z"));
  assert.deepEqual(
    before.map((x) => x.r.id),
    [1],
  );
  markRead(b, before, true);
  const due = noticesDue(b, now);
  assert.equal(due.length, 3);
  assert.equal(new Set(due.map((x) => x.id)).size, 3);
  assert.equal(desktopBatch(b, now, []).length, 2);
});

test("shared receipt migration does not reissue an old tab's notification and prunes expired receipts", async () => {
  const board = create([item(1), item(2)]);
  const key = "migration";
  const stale = "3@2026-12-20";
  const shared = new Map([[key, JSON.stringify([stale, "1@" + today])]]);
  const old = new Map([[key, JSON.stringify(["2@" + today])]]);
  let shown = 0;
  await deliverBatch({
    board, key, now, active: () => true,
    storage: { getItem: k => shared.get(k) ?? null, setItem: (k,v) => shared.set(k,v) },
    legacyStorage: { getItem: k => old.get(k) ?? null, removeItem: k => old.delete(k) },
    show: async () => { shown++; },
  });
  assert.equal(shown, 0);
  assert.equal(old.size, 0);
  assert.deepEqual(JSON.parse(shared.get(key)), ["1@" + today, "2@" + today]);
});
