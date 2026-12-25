import { test } from "node:test";
import assert from "node:assert/strict";
import { capture, suggest } from "../src/suggest.ts";
test("capture crosses month boundaries and handles noon and midnight", () => {
  assert.deepEqual(
    capture("Review tomorrow at 12 am for 45 minutes", "2026-12-31"),
    {
      title: "Review",
      date: "2027-01-01",
      time: "00:00",
      priority: 2,
      minutes: 45,
    },
  );
  assert.equal(capture("Read at 12 pm", "2026-02-28").time, "12:00");
  assert.throws(() => capture("Read at 25:00", "2026-02-28"));
});
test("scheduler respects meetings, priorities, locks, days and breaks", () => {
  const date = "2026-12-25",
    now = new Date(date + "T08:00");
  const items = [
    { date, time: "09:10", minutes: 45 },
    { date, priority: 2 },
    { date, priority: 0 },
    { date, locked: true },
  ];
  const { slots } = suggest(items, {}, date, now);
  assert.deepEqual(
    slots.map((x) => x.time),
    ["10:00", "10:35"],
  );
  assert.equal(slots[0].priority, 0);
  assert.equal(suggest(items, { days: [] }, date, now).slots[0].time, "");
  assert.equal(items[1].time, undefined);
});
test("schedule crosses midnight, preserves next-day meetings, blocks missing dependencies", () => {
  const date = "2026-12-25",
    next = "2026-12-26",
    now = new Date(date + "T18:00");
  const work = { days: [5], start: "23:00", end: "03:00" };
  const items = [
    { id: 1, date, priority: 3, minutes: 60 },
    { id: 2, date, priority: 0, dependencies: [1], minutes: 30 },
    { id: 3, date: next, time: "00:30", minutes: 30 },
    { id: 4, date, dependencies: [8] },
  ];
  const { slots, capacity } = suggest(items, work, date, now);
  assert.equal(capacity, 240);
  assert.equal(slots.find((x) => x.id === 2).date, next);
  assert.equal(slots.find((x) => x.id === 2).time, "01:05");
  assert.equal(slots.find((x) => x.id === 4).time, "");
  assert.equal(items[1].date, date);
});
test("cyclic or past deadline work is never silently scheduled", () => {
  const date = "2026-12-25";
  const items = [
    { id: 1, date, dependencies: [2] },
    { id: 2, date, dependencies: [1] },
    { id: 3, date, deadline: "2026-12-23" },
  ];
  const result = suggest(items, {}, date, new Date(date + "T06:00"));
  assert.equal(
    result.slots.some((x) => x.time),
    false,
  );
  assert.equal(
    capture("Schedule my assignment before Friday", "2026-12-22").deadline,
    "2026-12-24",
  );
});
import { horizon } from "../src/suggest.ts";
test("multi-day previews spread overflow, skip days off and leave the source untouched", () => {
  const date = "2026-12-25",
    items = [1, 2, 3].map((id) => ({ date, id, priority: id, minutes: 60 }));
  const slots = horizon(
    items,
    { start: "09:00", end: "10:00" },
    date,
    7,
    new Date(date + "T08:00"),
    5,
  );
  assert.deepEqual(
    slots.map((x) => x.date),
    [date, "2026-12-28", "2026-12-29"],
  );
  assert.ok(items.every((x) => !x.time && x.date === date));
});
