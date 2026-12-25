import { test } from "node:test";
import assert from "node:assert/strict";
import { metrics, sla } from "../src/modules.ts";
test("module statistics avoid invented grades and attendance", () => {
  assert.equal(metrics([], "Grades"), "Weighted GPA · —");
  assert.equal(
    metrics(
      [
        { points: 8, credits: 3 },
        { points: 6, credits: 1 },
      ],
      "Grades",
    ),
    "Weighted GPA · 7.50",
  );
  assert.equal(
    metrics([{ classes: 10, attended: 9 }], "Attendance"),
    "Attendance · 90.00%",
  );
  assert.match(
    sla({ sla: "2026-12-25T00:00Z" }, Date.parse("2026-12-25T01:00Z")),
    /Overdue by 60/,
  );
});
import {
  invoiceBalance,
  attendanceNeeded,
  gradeSummary,
  activityStreak,
  recordTransitions,
} from "../src/modules.ts";
test("balance matches linked payments in the invoice currency to the cent", () => {
  const inv = { id: 15, amount: "10.10", currency: "INR" };
  assert.equal(
    invoiceBalance(inv, [
      { invoiceId: 15, module: "Payments", amount: "3.25", currency: "INR" },
      { invoiceId: 15, module: "Payments", amount: 1, currency: "USD" },
      { invoiceId: 5, module: "Payments", amount: 5, currency: "INR" },
    ]),
    6.85,
  );
});
test("attendance recovery, semester grades, activity streaks and reopening", () => {
  assert.equal(attendanceNeeded(7, 10, 75), 2);
  assert.equal(attendanceNeeded(7, 10, 100), null);
  assert.deepEqual(
    gradeSummary([
      { term: "A", credits: 1, points: 7 },
      { term: "B", credits: 3, points: 9 },
    ]),
    [
      ["A", "7.00"],
      ["B", "9.00"],
    ],
  );
  assert.equal(
    activityStreak(["2026-12-24", "2026-12-25", "2026-12-22"], "2026-12-25"),
    2,
  );
  const old = { id: 1, status: 0, title: "test", type: "Ticket" },
    closed = { ...old, status: 3 };
  recordTransitions([old], [closed], 5000);
  assert.equal(closed.completedAt, 5000);
  const open = { ...closed, status: 0 };
  recordTransitions([closed], [open], 7000);
  assert.equal(open.completedAt, undefined);
  assert.equal(open.revisions.length, 2);
});
