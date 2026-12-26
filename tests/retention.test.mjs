import test from "node:test";
import assert from "node:assert/strict";
import { reviewArchive, removeReviewed } from "../src/retention.ts";
import { ledger } from "../src/workflows.ts";
const now = Date.parse("2026-12-26T12:00:00Z");
const make = (id, p = {}) => ({
  id,
  archived: true,
  archivedAt: now - 30 * 86400000,
  type: "Task",
  title: "Archived " + id,
  ...p,
});
test("retention is optional and protects active, legacy, linked, imported and regulated records", () => {
  const items = [
    make(1),
    make(2, { archived: false }),
    make(3, { archivedAt: undefined }),
    make(4, { type: "Ticket" }),
    make(5, { module: "Invoices" }),
    make(6, { archivedAt: now }),
    make(7, { sourceKey: "Gmail:id" }),
    make(8),
    make(9),
    make(10, { dependencies: [8] }),
    make(11, { locked: true }),
  ];
  const b = { items, sessions: [{ task: 9, minutes: 5 }] };
  assert.deepEqual(reviewArchive(b, now), []);
  for (const days of [0, -1, 15, 60])
    assert.deepEqual(reviewArchive({ ...b, retentionDays: days }, now), []);
  b.retentionDays = 30;
  const eligible = reviewArchive(b, now);
  assert.deepEqual(
    eligible.map((x) => x.id),
    [1],
  );
  assert.throws(() => removeReviewed(b, [...eligible, items[6]], now));
  assert.equal(b.items.length, 11);
  removeReviewed(b, eligible, now);
  assert.deepEqual(b.items, items.slice(1));
});
test("archive review requires a matching snapshot and never touches tasks created after review", () => {
  const b = { retentionDays: 7, items: [make(1), make(2)], counter: 4 };
  const snap = reviewArchive(b, now);
  b.items[0].title = "Changed";
  assert.throws(() => removeReviewed(b, snap, now));
  b.items[0].title = "Archived 1";
  b.items.push(make(3));
  removeReviewed(b, snap, now);
  assert.deepEqual(b.items, [make(3)]);
  assert.equal(b.counter, 4);
});
test("business monthly totals isolate currencies and skip incomplete fields and non-ledger items", () => {
  const r = (amount, patch = {}) => ({
    amount,
    currency: "INR",
    module: "Revenue",
    date: "2026-12-10",
    ...patch,
  });
  const rows = [
    r("10.15"),
    r("3.10", { module: "Expenses" }),
    r("8.05", { currency: "EUR", module: "Expenses" }),
    r("500.00", { module: "Invoices" }),
    r("600.00", { module: "Payments" }),
    r(200, { archived: true }),
    r("1.005"),
    r("0.10"),
    r(1, { date: "2025-12-15" }),
    r(""),
    r("1", { currency: "" }),
  ];
  assert.deepEqual(ledger(rows, "2026-12"), {
    totals: [
      { currency: "EUR", income: "0.00", expenses: "8.05", balance: "-8.05" },
      { currency: "INR", income: "10.25", expenses: "3.10", balance: "7.15" },
    ],
    invalid: 3,
  });
  assert.deepEqual(ledger(rows, "2027-01"), { totals: [], invalid: 0 });
  assert.throws(() => ledger(rows, "2026-99"));
});
