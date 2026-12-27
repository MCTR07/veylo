import { test } from "node:test";
import assert from "node:assert/strict";
import { recordTransitions, sla } from "../src/modules.ts";
import { noticesDue } from "../src/notifications.ts";
import { restore } from "../src/restore.ts";
import { defaults } from "../src/dailyModel.ts";
import {
  ticketAge,
  inputTime,
  manualDeadline,
  ticketRule,
} from "../src/ticketSla.ts";
const now = Date.parse("2026-11-01T05:45:17.000Z"),
  minute = 60000;
const ticket = (id = 1, more = {}) => ({
  id,
  title: "Check link",
  group: "inbox",
  status: 0,
  type: "Ticket",
  priority: 1,
  severity: "3",
  ...more,
});
const policy = { slaHours: 8, slaRules: { priority1: 60, severity3: 30 } };
test("shorter priority or severity wins and the previous per-board default is preserved", () => {
  assert.deepEqual(ticketRule(policy, ticket()), {
    source: "severity3",
    minutes: 30,
  });
  assert.equal(ticketRule(policy, ticket(1, { severity: "2" })).minutes, 60);
  assert.equal(
    ticketRule(policy, ticket(1, { severity: "0", priority: 3 })).minutes,
    480,
  );
  assert.equal(ticketRule({}, ticket()), null);
  const rows = [
    ticket(),
    ticket(2, { type: "Task" }),
    ticket(3, { sla: "2026-11-02T11:00" }),
  ];
  recordTransitions([], rows, now, policy);
  assert.equal(Date.parse(rows[0].sla), now + 30 * minute);
  assert.equal(rows[1].sla, undefined);
  assert.equal(rows[2].sla, "2026-11-02T11:00");
});
test("reopening, policy changes and editing the title cannot rewrite an existing deadline", () => {
  const first = ticket();
  recordTransitions([], [first], now, policy);
  const edited = { ...first, status: 3, title: "Updated" };
  recordTransitions([first], [edited], now + 30000, { slaHours: 3 });
  assert.equal(edited.sla, first.sla);
  assert.equal(edited.revisions[0].sla, first.sla);
  assert.equal(ticketAge(edited, now + 600000), "Resolved in 1 min");
  const open = { ...edited, status: 1 };
  recordTransitions([edited], [open], now + minute, { slaHours: 3 });
  assert.equal(open.sla, first.sla);
  assert.equal(ticketAge(open, now + 1500 * minute), "Open for 1 d 1 h");
  const copy = { ...open, id: 2 };
  recordTransitions([open], [open, copy], now + minute, { slaHours: 3 });
  assert.equal(Date.parse(copy.sla), now + 181 * minute);
  const override = { ...open, sla: "2026-12-01T09:00" };
  recordTransitions([open], [override], now + minute, policy);
  assert.equal(override.slaRule, undefined);
  assert.equal(override.sla, "2026-12-01T09:00");
});
test("SLA countdown and notification keep exact elapsed time through repeated local clock hours", () => {
  const before = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const t = ticket();
    recordTransitions([], [t], now, policy);
    const due = now + 30 * minute;
    assert.equal(inputTime(t.sla), "2026-11-01T01:15");
    assert.equal(sla(t, now), "30 min remaining");
    assert.equal(sla(t, due), "Due now");
    assert.equal(sla(t, due + 1000), "Overdue by 1 min");
    assert.equal(noticesDue({ items: [t] }, new Date(due - 1)).length, 0);
    assert.equal(noticesDue({ items: [t] }, new Date(due))[0].due, due);
    assert.throws(() => manualDeadline("2026-03-08T02:30"));
    assert.equal(
      inputTime(manualDeadline("2026-11-02T09:30")),
      "2026-11-02T09:30",
    );
    assert.equal(sla({ ...t, sla: "bad" }, now), "Check SLA date");
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});
test("backups accept established deadlines and reject malformed rules", () => {
  const board = {
    ...defaults,
    profile: { name: "Test", theme: "system", days: [1] },
    example: false,
    v4: true,
    counter: 2,
    items: [ticket(1, { sla: "2026-11-01T11:00" })],
  };
  const read = (more) => restore(JSON.stringify({ ...board, ...more }), board);
  assert.deepEqual(read(policy).slaRules, policy.slaRules);
  assert.equal(read({ slaHours: 0 }).slaHours, 0);
  for (const slaRules of [
    null,
    [],
    { other: 30 },
    { priority1: "5" },
    { severity0: 1 },
    { priority2: -2 },
    { priority1: 0 },
    { severity3: 525601 },
    { severity2: 0.5 },
  ])
    assert.throws(() => read({ slaRules }));
  for (const slaHours of ["8", -2, 10000, 1.3])
    assert.throws(() => read({ slaHours }));
});

test("a repeated clock minute does not hide an earlier ticket reminder or reuse a read deadline", () => {
  const before = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const t = ticket(1, { date: "2026-11-01", time: "01:15" });
    recordTransitions([], [t], now, policy);
    const b = { items: [t] };
    const earlier = noticesDue(b, new Date(now));
    assert.equal(earlier.length, 1);
    assert.equal(earlier[0].due, Date.parse("2026-11-01T05:15:00Z"));
    const later = noticesDue(b, new Date(now + 30 * minute));
    assert.equal(later.length, 2);
    assert.notEqual(later[0].id, later[1].id);
    assert.equal(later[1].due, now + 30 * minute);
    const id = later[1].id;
    process.env.TZ = "Asia/Kolkata";
    assert.equal(
      noticesDue(b, new Date(now + 30 * minute)).find(
        (n) => n.due === now + 30 * minute,
      ).id,
      id,
    );
    t.sla = new Date(now + 31 * minute).toISOString();
    assert.ok(
      !noticesDue(b, new Date(now + 31 * minute)).some((n) => n.id === id),
    );
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});
