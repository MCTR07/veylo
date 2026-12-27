import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { baseline } from "./database-fixture.mjs";

test("verified Veylo sign-ins are private, bounded and survive session end", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const { a, b, c, sa, sb, sc } = await baseline(db);
  for (const name of ["security", "ai_limits", "session_controls"])
    await db.exec(
      await readFile("supabase/proposals/" + name + ".sql", "utf8"),
    );
  const as = (uid, sid, aal = "aal2") =>
    db.exec(
      `reset role; set test.uid='${uid}';set test.sid='${sid}';set test.aal='${aal}';set role authenticated;`,
    );
  const devices = () => db.query("select veylo_devices()");
  const history = async () =>
    (await db.query("select veylo_sign_ins() h")).rows[0].h;
  await db.exec(
    `insert into veylo_internal.owner_account(user_id) values ('${a}');set role anon`,
  );
  await assert.rejects(history, /permission denied/);
  await as(b, sb, "aal1");
  await assert.rejects(history, /Access denied/);
  await assert.rejects(devices, /Access denied/);
  await as(b, sb);
  await assert.rejects(
    db.query("select * from veylo_internal.sign_ins"),
    /permission denied/,
  );
  await assert.rejects(
    db.query("delete from veylo_internal.sign_ins"),
    /permission denied/,
  );
  assert.deepEqual(await history(), []);
  await devices();
  await devices();
  const initial = await history();
  assert.equal(initial.length, 1);
  assert.deepEqual(Object.keys(initial[0]).sort(), ["mfa", "started", "state"]);
  assert.equal(initial[0].state, "current");
  assert.equal(initial[0].mfa, true);
  assert.ok(Number.isFinite(Date.parse(initial[0].started)));
  await as(a, sa);
  assert.deepEqual(await history(), []);
  await as(c, sc, "aal1");
  await devices();
  assert.equal((await history())[0].mfa, false);
  await db.exec(
    `reset role; insert into auth.mfa_factors values ('${c}','verified','totp');update auth.sessions set aal='aal2' where id='${sc}'`,
  );
  await as(c, sc);
  await devices();
  const upgraded = await history();
  assert.equal(upgraded.length, 1);
  assert.equal(upgraded[0].mfa, true);
  await as(b, sb);
  const newSession = async (age, user = b) => {
    const id = crypto.randomUUID();
    await db.exec(
      `reset role; insert into auth.sessions(id,user_id,created_at,aal) values ('${id}','${user}',now()-interval '${age} minutes','aal2');`,
    );
    await as(user, id);
    await devices();
    return id;
  };
  const ended = await newSession(1);
  const expired = await newSession(2);
  const blocked = await newSession(3);
  await db.exec(
    `reset role; delete from auth.sessions where id='${ended}';update auth.sessions set not_after=now()-interval '1 minute' where id='${expired}'`,
  );
  await as(b, sb);
  assert.deepEqual(
    (await history()).map((r) => r.state),
    ["current", "ended", "expired", "active"],
  );
  await db.query("select veylo_revoke_device($1)", [blocked]);
  assert.equal((await history())[3].state, "blocked");
  for (const sid of [ended, expired, blocked, sa]) {
    await as(b, sid);
    await assert.rejects(history, /Access denied/);
  }
  await as(b, sb);
  await db.exec("set test.client='other-app'");
  await assert.rejects(history, /Access denied/);
  await db.exec("set test.client=''");
  await db.exec(
    `reset role;update veylo_internal.sign_ins set started=now()-interval '31 days' where sid='${ended}'`,
  );
  await as(b, sb);
  assert.equal((await history()).length, 3);
  const prune = async () =>
    (await db.query("select veylo_internal.prune_sign_ins() as n")).rows[0].n;
  await assert.rejects(prune, /permission denied/);
  await db.exec("reset role; set role anon");
  await assert.rejects(prune, /permission denied/);
  await db.exec("reset role");
  await db.exec(`insert into veylo_internal.sign_ins(account,sid,started,mfa)
    select '${b}',gen_random_uuid(),now()-interval '32 days',false from generate_series(1,1000)`);
  assert.equal(await prune(), 1000);
  assert.equal(await prune(), 1);
  assert.equal(await prune(), 0);
  await as(b, sb);
  await devices();
  for (let i = 4; i < 27; i++) await newSession(i);
  await as(b, sb);
  const latest = await history();
  assert.equal(latest.length, 20);
  assert.equal(latest[0].state, "current");
  assert.ok(
    latest.every(
      (r, i) =>
        !i || Date.parse(r.started) <= Date.parse(latest[i - 1].started),
    ),
  );
  await db.exec("reset role");
  const count = async () =>
    (
      await db.query(
        "select count(*)::int n from veylo_internal.sign_ins where account=$1",
        [b],
      )
    ).rows[0].n;
  assert.equal(await count(), 20);
  await db.query("delete from auth.users where id=$1", [b]);
  assert.equal(await count(), 0);
  await as(c, sc);
  assert.equal((await history()).length, 1);
});
