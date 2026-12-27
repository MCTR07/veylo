import test from "node:test";
import assert from "node:assert/strict";
import { restore, reconcile } from "../src/restore.ts";
import { defaults } from "../src/dailyModel.ts";
const board = {
  ...defaults,
  v4: true,
  example: true,
  counter: 2,
  profile: { name: "Test", theme: "system", days: [1] },
  items: [
    {
      id: 1,
      title: "Keep",
      priority: 2,
      status: 0,
      group: "inbox",
      date: "2026-02-03",
    },
  ],
};
test("restore validates before replacing, preserves dismissed example and rejects malformed data", () => {
  const read = (overrides) =>
    restore(JSON.stringify({ ...board, ...overrides }), {
      ...board,
      example: false,
    });
  assert.deepEqual(read({}), { ...board, example: false });
  for (const v of [
    { counter: 1 },
    { items: [{ ...board.items[0], dependencies: [1] }] },
    { items: [{ ...board.items[0], dependencies: [404] }] },
    { items: [{ ...board.items[0], archived: "false" }] },
    { prefix: "invalid\u0000" },
    { retentionDays: -1 },
    { items: [{ ...board.items[0], archivedAt: "last week" }] },
    { importDays: { Gmail: 7 } },
    { importDays: { "Google Calendar": 366 } },
    { items: [...board.items, ...board.items] },
    { groups: [] },
    { profile: { role: "admin" } },
    { role: "admin" },
    { items: [{ ...board.items[0], steps: 4 }] },
    { profile: { ...board.profile, photo: "javascript:alert(1)" } },
    { items: [{ ...board.items[0], group: "missing" }] },
  ])
    assert.throws(() => read(v));
});
test("offline reconciliation preserves independent edits and fails closed on collisions", () => {
  const left = structuredClone(board);
  left.items[0].title = "Mine";
  const right = structuredClone(board);
  right.profile.name = "Cloud";
  assert.equal(reconcile(board, left, right).profile.name, "Cloud");
  assert.equal(reconcile(board, left, right).items[0].title, "Mine");
  right.items[0].title = "Other";
  assert.throws(() => reconcile(board, left, right), /conflict/i);
});
test("reject malformed optional workspace structures and do not import notification consent", () => {
  const backup = (fields) =>
    restore(JSON.stringify({ ...board, ...fields }), board);
  for (const fields of [
    { options: { custom4: {} } },
    { accent: "var(--external)" },
    { editorWidth: "760" },
    { editorWidth: 100000 },
    { sidebarWidth: -1 },
    { fontSize: 2.5 },
    { savedFilters: [{ name: "Broken", rules: { status: "99" } }] },
    { layouts: [{ name: "No" }] },
    { items: [{ ...board.items[0], details: { Client: [] } }] },
    { alerts: { desktop: "yes" } },
    { sessions: [{ date: "1997-01-01", minutes: {} }] },
  ])
    assert.throws(() => backup(fields));
  assert.equal(backup({ alerts: { desktop: true } }).alerts.desktop, false);
});
