// Run only on a trusted encrypted volume. PG* settings must identify a read-only
// backup connection. No credentials, SQL dumps or restored rows are printed.
import { PGlite } from "@electric-sql/pglite";
import { execFileSync } from "node:child_process";
import { readFile, readdir, writeFile, mkdir, stat } from "node:fs/promises";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
const mode = process.argv[2];
const dir = resolve(process.env.VEYLO_BACKUPS || "backups");
function read(sql) {
  if (!process.env.PGHOST || !process.env.PGDATABASE || !process.env.PGUSER)
    throw Error("Missing explicit backup connection");
  return execFileSync(
    "psql",
    ["-X", "-w", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    {
      encoding: "utf8",
      maxBuffer: 128 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
      env: {
        ...process.env,
        PGSSLMODE: "verify-full",
        PGOPTIONS: "-c default_transaction_read_only=on -c row_security=off",
      },
    },
  ).trim();
}
async function drill(rows, expected) {
  const db = new PGlite();
  try {
    await db.exec(
      "create table restored(owner uuid primary key, revision integer not null check(revision>0), board jsonb not null check(jsonb_typeof(board->'items')='array' and board ? 'groups'))",
    );
    for (const row of rows)
      await db.query("insert into restored values ($1,$2,$3)", [
        row.owner,
        row.revision,
        JSON.stringify(row.board),
      ]);
    const actual = (
      await db.query("select count(*)::integer as n from restored")
    ).rows[0].n;
    const restored = await db.query("select owner,revision,board from restored order by owner");
    const ordered = rows.map(({owner,revision,board})=>({owner,revision,board})).sort((a,b)=>a.owner.localeCompare(b.owner));
    assert.deepEqual(restored.rows, ordered);
    console.log({ actual, expected, ownershipAndContentsMatch:true });
    assert.equal(
      actual,
      expected,
      "Row count differs. Check for writes after the snapshot.",
    );
  } finally {
    await db.close();
  }
}
try {
  if (mode === "self-test")
    await drill(
      [
        {
          owner: crypto.randomUUID(),
          revision: 1,
          board: { groups: [{}], items: [] },
        },
      ],
      1,
    );
  else if (mode === "snapshot") {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    assert.equal((await stat(dir)).mode & 0o077, 0);
    const lines = read("select row_to_json(w) from public.veylo_workspaces w");
    const rows = lines ? lines.split("\n").map((x) => JSON.parse(x)) : [];
    await drill(rows, rows.length);
    await writeFile(
      join(dir, "veylo-" + Date.now() + ".json"),
      JSON.stringify(rows),
      { mode: 0o600, flag: "wx" },
    );
  } else if (mode === "verify") {
    const file = (await readdir(dir))
      .filter((x) => /^veylo-\d+\.json$/.test(x))
      .sort()
      .at(-1);
    assert.ok(file);
    await drill(
      JSON.parse(await readFile(join(dir, file), "utf8")),
      Number(read("select count(*) from public.veylo_workspaces")),
    );
  } else throw Error();
} catch {
  console.error(
    "Recovery check failed. Check connection, file permissions, format and counts.",
  );
  process.exitCode = 1;
}
