import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/dailyModel.ts";
import { reconcile, reviewConflicts } from "../src/restore.ts";

const task = (id, title = "Task " + id) => ({
  id,
  title,
  priority: 2,
  status: 0,
  group: "inbox",
  date: "2026-12-26",
});
const initial = {
  ...defaults,
  v4: true,
  example: true,
  profile: { name: "Tester", theme: "system", days: [1] },
  counter: 4,
  items: [task(1), task(2), task(3)],
};
const copies = () => [
  initial,
  structuredClone(initial),
  structuredClone(initial),
];
test("two conflicting fields need separate choices without losing other edits", () => {
  const [base, local, cloud] = copies();
  local.items[0].title = "Device title";
  cloud.items[0].title = "Cloud title";
  local.items[0].notes = "Only local";
  cloud.items[0].priority = 0;
  local.profile.name = "One";
  cloud.profile.name = "Two";
  cloud.example = false;
  const overlaps = reviewConflicts(base, local, cloud);
  assert.equal(overlaps.length, 2);
  const picked = new Map();
  for (const entry of overlaps) {
    assert.throws(() => reconcile(base, local, cloud, picked), /conflict/i);
    picked.set(entry.key, entry.path.at(-1) === "title" ? "device" : "cloud");
  }
  const combined = reconcile(base, local, cloud, picked);
  assert.equal(combined.profile.name, "Two");
  assert.equal(combined.items[0].title, "Device title");
  assert.equal(combined.items[0].notes, "Only local");
  assert.equal(combined.items[0].priority, 0);
  assert.equal(combined.example, false);
  assert.equal(local.example, true);
  assert.equal(cloud.items[0].notes, undefined);
  assert.throws(
    () =>
      reconcile(
        base,
        local,
        cloud,
        new Map(overlaps.map((x) => [x.key, "unknown"])),
      ),
    /conflict/i,
  );
});
test("two devices adding distinct records preserve both and the higher counter", () => {
  const [base, local, cloud] = copies();
  local.items.push(task(4));
  local.counter = 5;
  cloud.items.unshift(task(5));
  cloud.counter = 6;
  assert.deepEqual(reviewConflicts(base, local, cloud), []);
  const result = reconcile(base, local, cloud);
  assert.deepEqual(
    result.items.map((x) => x.id),
    [5, 1, 2, 3, 4],
  );
  assert.equal(result.counter, 6);
});
test("competing rank edits require review and preserve other fields and new rows", () => {
  const [base, local, cloud] = copies();
  local.items.reverse();
  cloud.items.push(cloud.items.shift());
  local.items.push(task(4));
  local.counter = 5;
  cloud.items[0].title = "Renamed";
  const list = reviewConflicts(base, local, cloud);
  assert.equal(list.length, 1);
  assert.throws(() => reconcile(base, local, cloud), /conflict/i);
  for (const [choice, order] of [
    ["device", [3, 2, 1]],
    ["cloud", [2, 3, 1]],
  ]) {
    const result = reconcile(
      base,
      local,
      cloud,
      new Map([[list[0].key, choice]]),
    );
    assert.deepEqual(
      result.items.filter((x) => x.id !== 4).map((x) => x.id),
      order,
    );
    assert.equal(result.items.find((x) => x.id === 2).title, "Renamed");
    assert.equal(result.items.length, 4);
  }
});
test("delete against edit is explicit, deleted prerequisites may not leave invalid data", () => {
  const [base, local, cloud] = copies();
  local.items.shift();
  cloud.items[0].title = "Important";
  const [removed] = reviewConflicts(base, local, cloud);
  assert.equal(removed.device, undefined);
  const keep = reconcile(base, local, cloud, new Map([[removed.key, "cloud"]]));
  assert.equal(keep.items[0].title, "Important");
  assert.equal(
    reconcile(base, local, cloud, new Map([[removed.key, "device"]])).items
      .length,
    2,
  );
  cloud.items[1].dependencies = [1];
  assert.throws(
    () => reconcile(base, local, cloud, new Map([[removed.key, "device"]])),
    /invalid/i,
  );
});
test("same ID creation is a whole-record conflict, malformed inputs are rejected", () => {
  const [base, local, cloud] = copies();
  local.counter = cloud.counter = 5;
  local.items.push(task(4, "One"));
  cloud.items.push(task(4, "Two"));
  const [sameId] = reviewConflicts(base, local, cloud);
  assert.equal(sameId.device.title, "One");
  assert.equal(sameId.cloud.title, "Two");
  assert.throws(() => reconcile(base, local, cloud), /conflict/i);
  assert.equal(
    reconcile(base, local, cloud, new Map([[sameId.key, "cloud"]])).items.at(-1)
      .title,
    "Two",
  );
  assert.throws(() => reviewConflicts(null, local, cloud));
  assert.throws(() =>
    reviewConflicts(base, local, {
      ...cloud,
      ...JSON.parse('{"__proto__":{"bad":true}}'),
    }),
  );
  cloud.items.push(task(4));
  assert.throws(() => reviewConflicts(base, local, cloud));
});
