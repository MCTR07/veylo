import test from "node:test";
import assert from "node:assert/strict";
import { workHours, validateHours } from "../src/workHours.ts";
import { suggest, horizon } from "../src/suggest.ts";
import { availableWindows } from "../src/coach.ts";
import { restore } from "../src/restore.ts";
import { defaults } from "../src/dailyModel.ts";

process.env.TZ = "UTC";
const fri = "2026-12-25";
const now = new Date(fri + "T01:00Z");
const split = {
  start: "09:00",
  end: "17:00",
  planningZone: "Asia/Kolkata",
  workPause: { start: "12:00", end: "13:00" },
};
const task = (id, minutes = 60) => ({
  id,
  title: "Task " + id,
  priority: 2,
  status: 0,
  date: fri,
  minutes,
});
test("two work periods, meetings, local dates and a protected break agree across smart planner and free windows", () => {
  const rows = [
    { ...task(1, 120), time: "03:30", meeting: true },
    task(2, 90),
    task(3, 30),
  ];
  const result = suggest(rows, split, fri, now, 5);
  assert.equal(result.capacity, 420);
  assert.deepEqual(
    result.slots.map((r) => r.time),
    ["07:30", "05:35"],
  );
  assert.deepEqual(availableWindows(rows, split, fri, now, 5), [
    { start: fri + " 05:35", end: fri + " 06:30", minutes: 55 },
    { start: fri + " 07:30", end: fri + " 11:30", minutes: 240 },
  ]);
  assert.equal(rows[1].time, undefined);
});
test("a night shift can pause after midnight and a dependency cannot start during that break", () => {
  const profile = {
    planningZone: "UTC",
    start: "22:00",
    end: "04:00",
    workPause: { start: "00:00", end: "01:00" },
  };
  const result = suggest(
    [task(1, 120), { ...task(2), dependencies: [1] }],
    profile,
    fri,
    now,
    10,
  );
  assert.equal(result.capacity, 300);
  assert.deepEqual(
    result.slots.map((r) => [r.date, r.time]),
    [
      [fri, "22:00"],
      ["2026-12-26", "01:00"],
    ],
  );
});
test("US daylight saving transitions use actual elapsed time and refuse ambiguous or skipped boundaries", () => {
  const p = {
    days: [0],
    planningZone: "America/New_York",
    start: "00:00",
    end: "04:00",
  };
  assert.equal(workHours("2026-03-08", p).capacity, 180);
  assert.equal(workHours("2026-11-01", p).capacity, 300);
  for (const [date, start] of [
    ["2026-03-08", "02:30"],
    ["2026-11-01", "01:30"],
  ]) {
    const hours = workHours(date, { ...p, start });
    assert.deepEqual(hours.windows, []);
    assert.match(hours.issue, /clock/i);
  }
});
test("dates on the far side of UTC show the actual device-local day and do not move fixed events", () => {
  const profile = {
    planningZone: "Pacific/Auckland",
    start: "09:00",
    end: "12:00",
  };
  const result = suggest(
    [task(1), { ...task(2), date: "2026-12-24", time: "20:00", locked: true }],
    profile,
    fri,
    new Date("2026-12-24T00:00Z"),
    5,
  );
  assert.equal(result.slots[0].date, "2026-12-24");
  assert.equal(result.slots[0].time, "21:05");
});
test("unsafe schedule configuration is rejected during restore", () => {
  const baseline = {
    ...defaults,
    v4: true,
    example: false,
    counter: 1,
    items: [],
    profile: { name: "Test", theme: "system", days: [1], ...split },
  };
  assert.equal(
    restore(JSON.stringify(baseline), baseline).profile.planningZone,
    split.planningZone,
  );
  for (const input of [
    { planningZone: "Unknown/Bad" },
    { workPause: { start: "16:00", end: "10:00" } },
    { workPause: { start: "11:00", end: "18:00" } },
    { workPause: "noon" },
  ]) {
    const profile = { ...baseline.profile, ...input };
    assert.ok(validateHours(profile));
    assert.throws(() =>
      restore(JSON.stringify({ ...baseline, profile }), baseline),
    );
    assert.deepEqual(workHours(fri, { ...profile, days: [5] }).windows, []);
  }
});
test("balancing spreads flexible tasks without moving locked work or missing deadlines", () => {
  const items = Array.from({ length: 6 }, (_, i) => task(i + 1));
  const days = [5, 6, 0];
  const result = horizon(items, { days, balanceWork: true }, fri, 3, now, 0);
  assert.deepEqual(
    result.map((x) => x.date),
    [fri, fri, "2026-12-26", "2026-12-26", "2026-12-27", "2026-12-27"],
  );
  const urgent = [
    { ...task(1, 180), deadline: fri },
    task(2, 180),
    { ...task(3, 480), date: "2026-12-26", time: "09:00", locked: true },
  ];
  const deadline = horizon(urgent, { days, balanceWork: true }, fri, 2, now, 0);
  assert.equal(deadline.length, 2);
  assert.ok(deadline.every((r) => r.time && r.date === fri));
  assert.ok(urgent.slice(0, 2).every((r) => !r.time));
});
test("balancing accounts for commitments on the first day, protecting dependency chains", () => {
  const items = [
    { ...task(1, 300), time: "09:00", meeting: true },
    task(2),
    task(3),
    task(4),
    { ...task(5), dependencies: [4] },
  ];
  const slots = horizon(
    items,
    { days: [5, 6], balanceWork: true },
    fri,
    2,
    now,
    0,
  );
  assert.ok(slots.every((r) => r.time));
  const instant = (id) => {
    const s = slots.find((r) => r.id === id);
    return Date.parse(s.date + "T" + s.time);
  };
  assert.ok(instant(5) >= instant(4) + 3600_000);
  assert.ok(slots.filter((r) => r.date === "2026-12-26").length >= 2);
});

import { capture, overdueCritical } from "../src/suggest.ts";
test("capture preserves an untitled review, cleans command punctuation and extracts deadlines", () => {
  const request = capture("Add a task tomorrow at 10 AM.", fri);
  assert.deepEqual(
    [request.title, request.time, request.date],
    ["", "10:00", "2026-12-26"],
  );
  const assignment = capture(
    "Schedule my assignment before Friday.",
    "2026-12-22",
  );
  assert.equal(assignment.title, "my assignment");
  assert.equal(assignment.deadline, "2026-12-24");
});
test("critical ticket queries and proposals honor actual SLA times, completion and deadlines", () => {
  const check = new Date(fri + "T10:00:00Z");
  const over = { ...task(1), type: "Ticket", priority: 0, sla: fri + "T09:30" };
  const today = { ...over, id: 2, sla: fri + "T11:30" };
  const rows = [
    over,
    today,
    { ...over, id: 3, status: 3 },
    { ...over, id: 4, archived: true },
    { ...today, id: 5, deadline: "2026-12-24" },
    { ...over, id: 6, priority: 2 },
  ];
  assert.deepEqual(
    overdueCritical(rows, fri, check).map((r) => r.id),
    [1, 5],
  );
  const slots = suggest(rows, {}, fri, check).slots;
  assert.equal(slots.find((r) => r.id === 1).reason, "SLA at risk");
  assert.equal(slots.find((r) => r.id === 2).time, "10:00");
  assert.equal(slots.find((r) => r.id === 5).reason, "Deadline at risk");
});

test("an ambiguous second local hour is not saved as the earlier hour", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const date = "2026-11-01";
    const fixed = { ...task(1, 120), time: "00:00", date, meeting: true };
    const flexible = { ...task(2), date };
    const result = suggest(
      [fixed, flexible],
      {
        days: [0],
        planningZone: "America/New_York",
        start: "00:00",
        end: "04:00",
      },
      date,
      new Date("2026-11-01T04:00Z"),
      0,
    );
    assert.equal(result.slots[0].time, "02:00");
    assert.ok(
      Date.parse(date + "T" + result.slots[0].time) >=
        Date.parse(date + "T00:00") + 120 * 60000,
    );
  } finally {
    process.env.TZ = previous;
  }
});
