import test from "node:test";
import assert from "node:assert/strict";
import {
  billableInvoice,
  objectiveProgress,
  courseTotals,
  agenda,
  decision,
  projectRollup,
} from "../src/workflows.ts";
test("invoice drafts round to the cent and cannot rebill an active time entry", () => {
  const r = {
    id: 42,
    title: "Work review",
    module: "Billable hours",
    minutes: 20,
    details: { Client: "Example", Currency: "inr", "Hourly rate": "500.00" },
  };
  const draft = billableInvoice(r, [], "2026-12-26");
  assert.equal(draft.amount, "166.67");
  assert.equal(draft.currency, "INR");
  assert.equal(draft.billingEntry, 42);
  assert.throws(() => billableInvoice(r, [draft], "2026-12-26"), /already/);
  for (const rate of ["1.234", "0", "-1", "Infinity", "1e20"])
    assert.throws(() =>
      billableInvoice(
        { ...r, details: { ...r.details, "Hourly rate": rate } },
        [],
        "2026-12-26",
      ),
    );
});
test("objective progress handles decreasing and increasing goals without inventing missing values", () => {
  assert.equal(objectiveProgress({ Target: "5", Current: "3" }), 60);
  assert.equal(
    objectiveProgress({ Target: "10", Baseline: "20", Current: "14" }),
    60,
  );
  assert.equal(objectiveProgress({ Target: "0", Current: "3" }), null);
  assert.equal(objectiveProgress({ Target: "5", Current: "" }), null);
});
test("grades keep original points and allow a configurable maximum and credit weighting", () => {
  const rows = [
    { credits: "2", points: "10" },
    { credits: "1", points: "7" },
  ];
  assert.equal(courseTotals(rows, 10, true), "9.00");
  assert.equal(courseTotals(rows, 10, false), "8.50");
  assert.equal(courseTotals(rows, 4, true), null);
  assert.equal(courseTotals([], 10, true), null);
});
test("timetable reports overlapping appointments across midnight and ignores archived work", () => {
  const a = { date: "2026-12-25", time: "23:30", minutes: 60, id: 1 };
  const b = { date: "2026-12-26", time: "00:15", minutes: 60, id: 2 };
  const schedule = agenda([b, a, { ...a, archived: true, id: 3 }]);
  assert.deepEqual(
    schedule.map((x) => [x.id, x.conflict]),
    [
      [1, true],
      [2, true],
    ],
  );
});
test("approval history is a local record and validates its decision and attribution", () => {
  const r = { module: "Approvals", status: 1, details: { Approver: "Office" } };
  const changes = decision(r, "Approved", "QA checked", 1);
  assert.equal(changes.status, 3);
  assert.deepEqual(changes.decisions, [
    { outcome: "Approved", reason: "QA checked", by: "Office", at: 1 },
  ]);
  assert.equal(
    decision({ ...r, ...changes }, "Needs changes", "Review", 2).status,
    1,
  );
  assert.throws(() => decision({ module: "Reports" }, "Approved", "OK", 1));
  assert.throws(() => decision(r, "Denied", "", 1));
  assert.equal(r.status, 1);
});
test("project summaries skip archived work and separate tracked time from submitted estimates", () => {
  assert.deepEqual(
    projectRollup(
      [
        { id: 1, minutes: 30, status: 3 },
        { id: 2, minutes: 25, status: 1 },
        { id: 3, archived: true },
      ],
      [
        { task: 1, minutes: 22 },
        { task: 3, minutes: 55 },
      ],
    ),
    { open: 1, completed: 1, estimate: 55, focus: 22 },
  );
});
