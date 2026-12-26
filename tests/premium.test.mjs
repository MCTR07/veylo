import test from "node:test";
import assert from "node:assert/strict";
import {
  occurrences,
  overlaps,
  changeBlock,
  quiet,
  inkFor,
  stats,
} from "../src/premium.ts";
test("repeat a month-end block, preserve leap days and prevent unconfirmed conflicts", () => {
  const dates = occurrences("2028-01-31", "Monthly", 3);
  assert.deepEqual(dates, ["2028-01-31", "2028-02-29", "2028-03-31"]);
  const a = { id: 1, date: dates[0], time: "23:30", minutes: 60 };
  const b = { id: 2, date: "2028-02-01", time: "01:00", minutes: 45 };
  assert.equal(overlaps(a, b), false);
  assert.throws(() => changeBlock([a, b], 2, { time: "00:20" }), /conflict/i);
  assert.equal(b.time, "01:00");
  assert.throws(
    () => changeBlock([{ ...a, locked: true }], 1, { minutes: 5 }),
    /locked/i,
  );
  assert.throws(() => occurrences("2028-01-31", "Daily", 600));
});
test("quiet hours wrap across midnight and contrast adapts to the selected accent", () => {
  assert.ok(quiet("22:00", "06:00", "05:59"));
  assert.ok(!quiet("22:00", "06:00", "06:00"));
  assert.ok(!quiet("09:00", "09:00", "09:00"));
  assert.equal(inkFor("#ffffff"), "#000000");
  assert.equal(inkFor("#191c22"), "#ffffff");
});
test("actual duration only includes measured sessions and known SLA outcomes", () => {
  const rows = [
    {
      id: 1,
      type: "Ticket",
      minutes: 30,
      sla: "2026-12-25T12:00Z",
      completedAt: Date.parse("2026-12-25T11:00Z"),
      status: 3,
    },
    { id: 2, type: "Ticket", status: 3 },
  ];
  const result = stats(rows, [
    { task: 1, minutes: 20 },
    { task: 0, minutes: 25 },
  ]);
  assert.deepEqual(result, {
    estimated: 30,
    actual: 20,
    within: 1,
    measured: 1,
  });
});
import { noticesDue } from "../src/premium.ts";
test("only due or imminent reminders surface and snooze stays quiet", () => {
  const now = new Date("2026-12-25T10:00:00");
  const items = [
    { id: 1, date: "2026-12-25", time: "18:00" },
    { id: 2, date: "2026-12-25", time: "10:05", meeting: true },
    { id: 3, date: "2026-12-24", type: "Ticket" },
    { id: 4, date: "2026-12-24", status: 3 },
  ];
  const b = { items, alerts: { lead: 10 } };
  const messages = noticesDue(b, now);
  assert.deepEqual(
    messages.map((m) => m.r.id),
    [2, 3],
  );
  assert.equal(
    noticesDue({ ...b, alerts: { lead: 10, ticket: false } }, now).length,
    1,
  );
  assert.equal(
    noticesDue({ ...b, snooze: { [messages[0].id]: now.getTime() + 10 } }, now)
      .length,
    1,
  );
});
import { priorityGrid, timeline, rememberFilter } from "../src/premium.ts";
test("priority grid and timeline preserve source order and distinguish overdue from planned", () => {
  const rows = [
    { id: 1, date: "2026-12-24", time: "22:35", priority: 3, status: 1 },
    { id: 2, date: "2026-12-24", time: "06:00", priority: 0, status: 2 },
    { id: 3, date: "2026-12-29", priority: 1, status: 0 },
    { id: 4, date: "2026-12-29", priority: 1, status: 3 },
    { id: 5, date: "2026-12-29", priority: 2, status: 0, archived: true },
  ];
  const original = structuredClone(rows);
  assert.deepEqual(
    priorityGrid(rows, "2026-12-25").map((a) => a.map((x) => x.id)),
    [[2], [3], [1], []],
  );
  assert.deepEqual(
    timeline(rows).map((r) => r.id),
    [2, 1, 3, 4],
  );
  assert.deepEqual(rows, original);
});
test("named filters preserve zero status, group and type without saving unknown attributes", () => {
  const a = rememberFilter([], "  Review ", {
    status: "0",
    priority: "2",
    group: "one",
    type: "Task",
    bad: 42,
  });
  assert.deepEqual(a, [
    {
      name: "Review",
      rules: { status: "0", priority: "2", group: "one", type: "Task" },
    },
  ]);
  assert.throws(() => rememberFilter(a, " ", {}));
  assert.throws(() => rememberFilter(a, "Copy", { status: "42" }));
  assert.deepEqual(rememberFilter(a, "Review", { priority: "0" }), [
    { name: "Review", rules: { priority: "0" } },
  ]);
});
import { recordInsights, recentBoards, seriesUpdate } from "../src/premium.ts";
test("daily observations replace the same date, exclude archived work and retain only genuine alert actions", () => {
  const before = { items: [] },
    now = new Date("2026-12-25T10:00:00");
  const n = {
    items: [
      { date: "2026-12-24", id: 1, status: 0 },
      { date: "2026-12-23", id: 2, status: 0, archived: true },
      { id: 3, date: "2026-12-23", status: 3 },
    ],
    seen: ["1@2026-12-24"],
  };
  recordInsights(before, n, now);
  assert.deepEqual(n.observations, [
    { date: "2026-12-25", overdue: 1, complete: 1, scheduled: 2 },
  ]);
  assert.equal(n.noticeHistory[0].action, "Read");
  const tomorrow = structuredClone(n);
  tomorrow.items[0].status = 3;
  recordInsights(n, tomorrow, new Date("2026-12-26T09:00:00"));
  assert.deepEqual(
    tomorrow.observations.map((x) => x.overdue),
    [1, 0],
  );
  const revised = structuredClone(tomorrow);
  revised.seen = [];
  recordInsights(tomorrow, revised, new Date("2026-12-26T09:10:00"));
  assert.equal(revised.observations.length, 2);
  assert.equal(revised.noticeHistory[0].action, "Unread");
  assert.ok(!("title" in revised.noticeHistory[0]));
});
test("recent boards update names, keep the active board first and are limited to five", () => {
  let list = [];
  for (let i = 0; i < 7; i++)
    list = recentBoards(list, String(i), "Board " + i);
  list = recentBoards(list, "5", "Renamed");
  assert.deepEqual(
    list.map((x) => x.id),
    ["5", "6", "4", "3", "2"],
  );
  assert.equal(list[0].name, "Renamed");
});
test("rescheduling a series previews overlaps and leaves locked, finished and unrelated rows unchanged", () => {
  const r = {
    id: 1,
    series: "a",
    date: "2026-12-25",
    time: "09:00",
    minutes: 60,
  };
  const rows = [
    r,
    { ...r, id: 2, date: "2026-12-26", time: "08:00" },
    { ...r, id: 3, date: "2026-12-27", locked: true, time: "10:00" },
    { ...r, id: 4, date: "2026-12-26", time: "09:30", series: "b" },
    { ...r, id: 5, date: "2026-12-27", status: 3 },
  ];
  const result = seriesUpdate(rows, r);
  assert.equal(result.conflict, true);
  assert.deepEqual(
    result.changes.map((x) => x.id),
    [2],
  );
  assert.equal(rows[1].time, "08:00");
});
