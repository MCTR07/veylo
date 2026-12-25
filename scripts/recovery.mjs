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
// Pull the available relations together under one statement snapshot. Abort if
// any known relation is unreadable. A missing grant must never mean zero rows.
function capture(countsOnly = false) {
  const present = JSON.parse(
    read(
      "select json_build_array(to_regclass('public.veylo_spaces') is not null, to_regclass('veylo_internal.attachments') is not null)",
    ),
  );
  const tables = [
    "public.veylo_workspaces",
    present[0] && "public.veylo_spaces",
    present[1] && "veylo_internal.attachments",
  ];
  const parts = tables.map((table) =>
    !table
      ? countsOnly
        ? "0"
        : "'[]'::json"
      : countsOnly
        ? "(select count(*) from " + table + ")"
        : "(select coalesce(json_agg(r),'[]'::json) from " + table + " r)",
  );
  const [primary, spaces, files] = JSON.parse(
    read("select json_build_array(" + parts.join(",") + ")"),
  );
  return { primary, spaces, files };
}
function count(snapshot) {
  return Object.fromEntries(
    ["primary", "spaces", "files"].map((k) => [k, snapshot[k].length]),
  );
}
async function drill(snapshot, expected) {
  const db = new PGlite();
  try {
    await db.exec(`
      create table boards(
        id uuid primary key, owner uuid not null, revision integer not null check(revision>0),
        body jsonb not null check(body ? 'items' and jsonb_typeof(body->'items')='array' and body ? 'groups' and jsonb_typeof(body->'groups')='array'),
        source jsonb not null, unique(id,owner)
      );
      create table files(
        id uuid primary key, board uuid not null, owner uuid not null,
        ticket uuid not null, data bytea not null check(octet_length(data) between 16 and 524288),
        source jsonb not null, foreign key(board,owner) references boards(id,owner)
      );
    `);
    assert.deepEqual(count(snapshot), expected);
    for (const key of ["primary", "spaces"]) {
      for (const r of snapshot[key]) {
        const id = key === "primary" ? r.owner : r.id;
        const result = await db.query(
          "insert into boards values($1,$2,$3,$4,$5) returning id,owner,revision,body,source",
          [id, r.owner, r.revision, JSON.stringify(r.board), JSON.stringify(r)],
        );
        assert.deepEqual(result.rows, [
          {
            id,
            owner: r.owner,
            revision: r.revision,
            body: r.board,
            source: r,
          },
        ]);
      }
    }
    for (const r of snapshot.files) {
      const { payload, ...meta } = r;
      assert.match(payload, /^\\x[0-9a-f]+$/);
      assert.equal(payload.length % 2, 0);
      assert.ok(payload.length >= 34 && payload.length <= 1048578);
      const result = await db.query(
        "insert into files values($1,$2,$3,$4,decode($5,'hex'),$6) returning id,board,owner,ticket,encode(data,'hex') as hex,source",
        [
          r.id,
          r.space ?? r.owner,
          r.owner,
          r.ticket,
          payload.slice(2),
          JSON.stringify(meta),
        ],
      );
      assert.deepEqual(result.rows, [
        {
          id: r.id,
          board: r.space ?? r.owner,
          owner: r.owner,
          ticket: r.ticket,
          hex: payload.slice(2),
          source: meta,
        },
      ]);
    }
    const check = (
      await db.query(
        "select (select count(*)::int from boards) as boards,(select count(*)::int from files) as files",
      )
    ).rows[0];
    assert.deepEqual(check, {
      boards: expected.primary + expected.spaces,
      files: expected.files,
    });
  } finally {
    await db.close();
  }
}
async function verify(snapshot, expected) {
  await drill(snapshot, expected);
  console.log({ ...expected, ownershipAndContentsMatch: true });
}
try {
  if (mode === "self-test") {
    const owner = crypto.randomUUID(),
      other = crypto.randomUUID(),
      space = crypto.randomUUID(),
      ticket = crypto.randomUUID();
    const board = { groups: [{ id: "inbox" }], items: [] };
    const sample = {
      primary: [
        { owner, revision: 1, board },
        { owner: other, revision: 3, board },
      ],
      spaces: [
        {
          owner,
          id: space,
          revision: 2,
          board: {
            ...board,
            items: [{ type: "Ticket", attachmentKey: ticket }],
          },
        },
      ],
      files: [
        {
          id: crypto.randomUUID(),
          space,
          owner,
          ticket,
          filename: "qa.jpg",
          payload: "\\xffd8ff" + "00".repeat(16) + "ffd9",
          removed_at: null,
        },
      ],
    };
    const expected = { primary: 2, spaces: 1, files: 1 };
    await verify(sample, expected);
    const wrong = structuredClone(sample);
    wrong.files[0].owner = other;
    await assert.rejects(drill(wrong, expected), (e) => e.code === "23503");
    await assert.rejects(drill(sample, { ...expected, files: 0 }), {
      code: "ERR_ASSERTION",
    });
    console.log("Rejected owner and count mismatches.");
  } else if (mode === "snapshot") {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    assert.equal((await stat(dir)).mode & 0o077, 0);
    const snapshot = capture();
    await verify(snapshot, count(snapshot));
    await writeFile(
      join(dir, "veylo-" + Date.now() + ".json"),
      JSON.stringify(snapshot),
      { mode: 0o600, flag: "wx" },
    );
  } else if (mode === "verify") {
    assert.equal((await stat(dir)).mode & 0o077, 0);
    const file = (await readdir(dir))
      .filter((x) => /^veylo-\d+\.json$/.test(x))
      .sort()
      .at(-1);
    assert.ok(file);
    const path = join(dir, file);
    assert.equal((await stat(path)).mode & 0o077, 0);
    const stored = JSON.parse(await readFile(path, "utf8"));
    await verify(
      Array.isArray(stored)
        ? { primary: stored, spaces: [], files: [] }
        : stored,
      capture(true),
    );
  } else throw Error();
} catch {
  console.error(
    "Recovery check failed. Check connection, file permissions, format, owners and counts.",
  );
  process.exitCode = 1;
}
