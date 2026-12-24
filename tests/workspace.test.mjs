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
  assert.equal(
    new Set(professions.map((p) => workspace(p).heading)).size,
    professions.length,
  );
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
import { combination } from "../src/workspace.ts";
import { joinedTeams } from "../src/teamGraph.ts";
test("mixed roles, shortcut overrides and category exclusions", () => {
  const prefs = {
    profession: "Student",
    additionalRoles: ["IT employee", "IT student"],
    controls: { "category:Incidents": false, Starred: false },
  };
  const m = combination(prefs);
  assert.equal(m.space, "College");
  assert.ok(m.visible("Tickets") && m.visible("Work") && m.visible("College"));
  assert.equal(m.categories.filter(([name]) => name === "Bugs").length, 1);
  assert.ok(
    !m.visible("Starred") &&
      !m.categories.some(([name]) => name === "Incidents"),
  );
  assert.equal(
    combination({ profession: "Non-IT employee" }).visible("Tickets"),
    false,
  );
  assert.equal(
    combination(
      { profession: "Non-IT employee", controls: { Tickets: false } },
      true,
    ).visible("Tickets"),
    false,
  );
});
test("Graph connector reads joined teams only and refuses off-site pagination", async (t) => {
  const pages = [
    { value: [{ id: "abc", displayName: "Planning", other: "unused" }] },
    { value: [], "@odata.nextLink": "https://example.com/" },
  ];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url.origin, "https://graph.microsoft.com");
    assert.equal(opts.redirect, "error");
    return Response.json(pages.shift());
  });
  const signal = new AbortController().signal;
  assert.deepEqual(await joinedTeams("mock", signal), [
    { id: "abc", displayName: "Planning" },
  ]);
  await assert.rejects(joinedTeams("mock", signal), /Invalid Graph page/);
});
