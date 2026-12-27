import { test } from "node:test";
import assert from "node:assert/strict";
import { DraftStorage } from "../src/draftStorage.ts";
const memory = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
};
const key = "veylo.draft.owner";
const state = (id) => ({
  items: [{ id }],
  groups: [],
  profile: { name: "Tester" },
});
test("interleaved tabs keep separate drafts and never erase each other's acknowledgments", () => {
  const shared = memory(),
    first = memory(),
    second = memory();
  const left = new DraftStorage(key, shared, first);
  const right = new DraftStorage(key, shared, second);
  assert.equal(left.load(), null);
  assert.equal(right.load(), null);
  assert.equal(left.write(state(1), state(3)), "device");
  assert.equal(right.write(state(2), state(3)), "tab");
  const recovered = new DraftStorage(key, shared, second);
  assert.deepEqual(recovered.load(), { board: state(2), base: state(3) });
  assert.equal(recovered.location, "tab");
  recovered.acknowledge(state(2));
  assert.equal(second.getItem(key), null);
  assert.equal(shared.getItem(key), JSON.stringify(state(1)));
  left.acknowledge(state(9));
  assert.equal(shared.getItem(key), JSON.stringify(state(1)));
  left.acknowledge(state(1));
  assert.equal(shared.getItem(key), null);
  assert.equal(shared.getItem(key + ".base"), null);
});
test("an older save cannot clear a newer draft, even after reloading or switching workspaces", () => {
  const shared = memory(),
    tab = memory();
  const a = new DraftStorage(key, shared, tab),
    b = new DraftStorage(key, shared, memory());
  a.write(state(1), state(0));
  b.load();
  b.write(state(2), state(0));
  a.acknowledge(state(1));
  assert.deepEqual(b.load().board, state(2));
  assert.equal(new DraftStorage(key + ".space", shared, tab).load(), null);
  assert.equal(new DraftStorage(key + "2", shared, tab).load(), null);
});
test("quota errors switch to tab storage or warn and retain the last durable copy", () => {
  const shared = memory(),
    tab = memory();
  const a = new DraftStorage(key, shared, tab);
  a.write(state(1), state(0));
  shared.setItem = () => {
    throw Error("quota");
  };
  assert.equal(a.write(state(2), state(0)), "tab");
  assert.deepEqual(new DraftStorage(key, shared, tab).load().board, state(2));
  tab.setItem = () => {
    throw Error("quota");
  };
  assert.equal(a.write(state(3), state(0)), "memory");
  assert.equal(a.location, "memory");
  assert.equal(shared.getItem(key), JSON.stringify(state(1)));
  assert.equal(tab.getItem(key), JSON.stringify(state(2)));
});
test("a damaged draft is retained for manual recovery", () => {
  const shared = memory();
  shared.setItem(key, "{partial data");
  const a = new DraftStorage(key, shared, memory());
  assert.throws(() => a.load());
  assert.equal(a.raw(), "{partial data");
});
test("failure to clear an old base cannot make a new draft look mergeable against that base", () => {
  const shared = memory(), tab = memory();
  const a = new DraftStorage(key, shared, tab);
  a.write(state(1), state(0));
  const remove = shared.removeItem;
  shared.removeItem = (k) => {
    if (k === key + ".base") throw Error("storage unavailable");
    remove(k);
  };
  assert.equal(a.write(state(2), state(9)), "tab");
  const durable = new DraftStorage(key, shared, memory()).load();
  assert.deepEqual(durable, { board: state(1), base: state(0) });
  assert.deepEqual(new DraftStorage(key, shared, tab).load(), { board: state(2), base: state(9) });
});
test("a damaged merge base still allows the intact device draft to be exported and reviewed without a base", () => {
  const shared = memory(), tab = memory();
  const a = new DraftStorage(key, shared, tab);
  a.write(state(1), state(0));
  for (const invalid of ["{damaged", "true", '{"items":[]}']) {
    shared.setItem(key + ".base", invalid);
    const reopened = new DraftStorage(key, shared, tab);
    assert.deepEqual(reopened.load(), { board: state(1), base: null });
    assert.equal(reopened.raw(), JSON.stringify(state(1)));
  }
});
test("failure to write the new comparison base leaves no stale base attached to the new draft", () => {
  const shared = memory(), tab = memory();
  const a = new DraftStorage(key, shared, tab);
  a.write(state(1), state(0));
  const write = shared.setItem;
  shared.setItem = (k, v) => {
    if (k === key + ".base") throw Error("quota");
    write(k, v);
  };
  assert.equal(a.write(state(2), state(9)), "tab");
  assert.deepEqual(new DraftStorage(key, shared, memory()).load(), { board: state(2), base: null });
  assert.deepEqual(new DraftStorage(key, shared, tab).load(), { board: state(2), base: state(9) });
});
