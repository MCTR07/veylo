import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { baseline } from "./database-fixture.mjs";
import { restore, storedSize } from "../src/restore.ts";
import { defaults, swapPositions } from "../src/dailyModel.ts";
const steps = [
  "security",
  "ai_limits",
  "session_controls",
  "spaces",
  "attachments",
  "support",
  "calendar",
  "integrity",
  "task_grants",
];
test("full rehearsal preserves both accounts, exact rank order and near-limit workspace through rollback and replay", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const { a, b, sa, sb } = await baseline(db);
  const role = (account, session) =>
    db.exec(
      `reset role;set test.uid='${account}';set test.sid='${session}';set test.aal='aal2';set role authenticated;`,
    );
  const item = (id, date = "2026-12-26") => ({
    id,
    group: "inbox",
    title: String.fromCharCode(64 + id),
    type: "Task",
    priority: 2,
    status: 0,
    date,
  });
  const board = {
    ...defaults,
    counter: 7,
    items: [1, 2, 3, 4, 5].map((n) => item(n)).concat([item(6, "2026-12-27")]),
  };
  swapPositions(board.items, 2, 5);
  swapPositions(board.items, 1, 4);
  assert.equal(board.items.map((x) => x.title).join(""), "DECABF");
  const second = {
    ...defaults,
    v4: true,
    profile: { name: "QA", theme: "system", days: [1] },
    example: false,
    counter: 1901,
    slaHours: 8,
    slaRules: { priority1: 60, severity3: 30 },
    items: Array.from({ length: 1900 }, (_, i) => ({
      ...item(i + 1),
      title: "Synthetic record " + i,
      notes: "QA".repeat(420),
    })),
  };
  const size = Buffer.byteLength(JSON.stringify(second));
  assert.ok(size > 1750000 && size < 2000000);
  const insert = (b) =>
    db.query("insert into public.veylo_workspaces(board) values($1)", [
      JSON.stringify(b),
    ]);
  await role(a, sa);
  await insert(board);
  await role(b, sb);
  await insert(second);
  for (const doc of [
    second,
    {
      x: 1.234e-8,
      y: 1e24,
      z: -1e-10,
      other: [0, {}, [], "అ: బ, 😀", null, true],
    },
  ]) {
    const sizeSQL = (
      await db.query("select octet_length($1::jsonb::text) bytes", [
        JSON.stringify(doc),
      ])
    ).rows[0].bytes;
    assert.equal(storedSize(doc), sizeSQL);
  }
  const padded = {
    ...second,
    padding: "x".repeat(2000001 - storedSize({ ...second, padding: "" })),
  };
  assert.ok(Buffer.byteLength(JSON.stringify(padded)) < 2000000);
  assert.throws(() => restore(JSON.stringify(padded), second));
  const exact = { ...padded, padding: padded.padding.slice(1) };
  assert.equal(storedSize(restore(JSON.stringify(exact), second)), 2000000);
  assert.deepEqual(restore(JSON.stringify(second), second), second);
  const snapshot = async () => {
    await db.exec("reset role");
    return (
      await db.query(
        "select owner,revision,board from public.veylo_workspaces order by owner",
      )
    ).rows;
  };
  const earlier = await snapshot();
  assert.equal(earlier.length, 2);
  assert.deepEqual(earlier.find((x) => x.owner === a).board, board);
  assert.deepEqual(earlier.find((x) => x.owner === b).board, second);
  assert.deepEqual(
    (await readdir("supabase/proposals"))
      .filter((f) => f.endsWith(".sql"))
      .sort(),
    steps.map((s) => s + ".sql").sort(),
  );
  const sql = (
    await Promise.all(
      steps.map((name) =>
        readFile("supabase/proposals/" + name + ".sql", "utf8"),
      ),
    )
  ).join("\n");
  const installed = async () =>
    !!(await db.query("select to_regclass('public.veylo_spaces') t")).rows[0].t;
  for (const finish of ["rollback", "commit"]) {
    await db.exec("begin;" + sql);
    assert.equal(await installed(), true);
    assert.deepEqual(await snapshot(), earlier);
    await role(a, sa);
    const visible = (
      await db.query("select owner,board,revision from public.veylo_workspaces")
    ).rows;
    assert.equal(visible.length, 1);
    assert.deepEqual(visible[0].board, board);
    assert.equal(
      (
        await db.query(
          "update public.veylo_workspaces set revision=revision+1 where owner=$1",
          [b],
        )
      ).affectedRows,
      0,
    );
    await db.exec("reset role;" + finish);
    assert.equal(await installed(), finish === "commit");
    assert.deepEqual(await snapshot(), earlier);
  }
  await role(a, sa);
  const update = (doc) =>
    db.query(
      "update public.veylo_workspaces set board=$1,revision=revision+1",
      [JSON.stringify(doc)],
    );
  for (const change of [
    { items: [item(1), item(1)] },
    { items: [item(0)] },
    { items: [item(7)] },
    { items: [item(1.2)] },
    { groups: [...board.groups, ...board.groups] },
    { items: [{ ...item(1), group: "missing" }] },
    { items: [{ ...item(1), dependencies: [1] }] },
    { items: [{ ...item(1), dependencies: [42] }] },
    { retentionDays: 1 },
    { slaHours: -1 },
    { slaRules: { priority4: 5 } },
    { slaRules: { severity3: 0 } },
    { slaRules: { priority1: "8" } },
    { slaRules: { severity1: 0.5 } },
    { slaRules: ["anything"] },
    { importDays: { "Google Calendar": -1 } },
  ]) {
    await assert.rejects(
      update({ ...board, ...change }),
      /Invalid workspace references/,
    );
  }
  assert.deepEqual(await snapshot(), earlier);
  await role(b, sb);
  const begin = performance.now();
  assert.equal((await update(second)).affectedRows, 1);
  t.diagnostic(
    "Large board re-save, PGlite only: " +
      size +
      " serialized bytes, " +
      Math.round(performance.now() - begin) +
      " ms.",
  );
  const after = await snapshot();
  assert.equal(after.find((x) => x.owner === b).revision, 2);
  assert.deepEqual(after.find((x) => x.owner === b).board, second);
});
