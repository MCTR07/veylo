import { test } from "node:test";
import assert from "node:assert/strict";
import { prepare, legacy, swapPositions } from "../src/dailyModel.ts";
test("exact rank exchanges preserve unrelated dates and survive serialization", () => {
  const a = [1, 2, 3, 4, 5].map((id) => ({ id, date: "2027-01-01" }));
  a.splice(2, 0, { id: 6, date: "2027-01-02" });
  swapPositions(a, 5, 2);
  swapPositions(a, 4, 1);
  swapPositions(a, 6, 3);
  assert.deepEqual(
    JSON.parse(JSON.stringify(a)).map((r) => r.id),
    [4, 5, 6, 3, 1, 2],
  );
});
test("new account has no sample records", () => {
  const b = prepare(null);
  assert.equal(b.items.length, 0);
  assert.deepEqual(
    b.groups.map((g) => g.name),
    ["Inbox"],
  );
});
test("only matching starter rows are set aside, with recovery data", () => {
  const b = structuredClone(legacy);
  b.items[1].title = "Actual work";
  b.items[2].notes = "Keep this";
  b.items[3].status = 0;
  b.items.push({ ...b.items[0], id: 13 });
  const clean = prepare(b);
  assert.deepEqual(
    clean.items.map((r) => r.id),
    [11, 10, 9, 13],
  );
  assert.equal(clean.recovered.length, 9);
  assert.equal(clean.legacyGroups.length, 3);
  assert.equal(prepare(legacy).groups[0].name, "Inbox");
  assert.equal(prepare({ ...clean, v4: true }).recovered.length, 9);
});
import { greeting, budgetFor, initBoard } from "../src/dailyModel.ts";
test("local greeting, birthday and overnight budget", () => {
  for (const [h, g] of [
    [8, "Good morning"],
    [12, "Good afternoon"],
    [18, "Good evening"],
  ])
    assert.equal(greeting(new Date(2026, 6, 3, h), "Rushi"), g + ", Rushi.");
  assert.equal(
    greeting(new Date(2026, 6, 3, 6), "Sam", "2000-07-03"),
    "Happy birthday, Sam.",
  );
  assert.equal(budgetFor({ start: "22:00", end: "06:00" }), 480);
});
test("example cannot enter statistics or return on its own", () => {
  const board = initBoard(null);
  assert.equal(board.example, true);
  assert.equal(board.items.length, 0);
  assert.equal(
    initBoard({ ...board, example: false, v4: true }).example,
    false,
  );
  assert.equal(initBoard(legacy).example, false);
});
import { attempts, expired, idleLimit } from "../src/limits.ts";
test("cooldown and idle expiry boundaries", () => {
  assert.deepEqual(attempts("[1,2,3,4,5,6]", 900001), [2, 3, 4, 5, 6]);
  assert.deepEqual(attempts("invalid", 900001), []);
  assert.equal(expired("1", idleLimit), false);
  assert.equal(expired("1", idleLimit + 1), true);
});
