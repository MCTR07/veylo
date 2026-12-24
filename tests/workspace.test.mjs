import { test } from "node:test";
import assert from "node:assert/strict";
import { ticketMatches, workspace, professions } from "../src/workspace.ts";
test("profession shortcuts preserve neutral fallback and category suggestions", () => {
  assert.equal(workspace("Student").space, "College");
  assert.equal(workspace("IT employee").categories[0][0], "Incidents");
  assert.equal(workspace("Freelancer").shortcut, "Client work");
  assert.equal(workspace("Professional").shortcut, "Work projects");
  assert.equal(workspace("Other").space, "Personal");
  assert.equal(workspace("toString").heading, "Workspace");
  assert.equal(new Set(professions.map((p) => workspace(p).heading)).size, 5);
});
test("queues separate tasks, archived tickets and resolved incidents", () => {
  const t = { type: "Ticket", priority: 0, status: 0, owner: " " };
  assert.ok(ticketMatches(t, "Critical"));
  assert.ok(ticketMatches(t, "Unassigned"));
  assert.ok(!ticketMatches({ ...t, type: "Task" }, "All tickets"));
  assert.ok(!ticketMatches({ ...t, archived: true }, "All tickets"));
  assert.ok(!ticketMatches({ ...t, status: 3 }, "Critical"));
  assert.ok(ticketMatches({ ...t, status: 3 }, "Resolved"));
});
