import { test } from "node:test";
import assert from "node:assert/strict";
import {
  eventPreview,
  publishEvent,
  calendarScope,
} from "../src/calendarWrite.ts";

const task = {
  id: 7,
  title: "Review",
  date: "2027-01-08",
  time: "10:30",
  minutes: 45,
  type: "Task",
  status: 0,
  notes: "Private",
  tags: "Private",
};
const google = "Google Calendar",
  ms = "Outlook Calendar";
const id = crypto.randomUUID();
const token = "synthetic";
const signal = () => new AbortController().signal;
test("only local, timed, single tasks are available for calendar creation", () => {
  for (const patch of [
    { title: " " },
    { id: -1 },
    { title: "in\nvalid" },
    { status: 3 },
    { meeting: true },
    { repeat: "Weekly" },
    { series: "series" },
    { time: "24:20" },
    { date: "2027-02-30" },
    { type: "Ticket" },
    { minutes: -10 },
    { minutes: 1450 },
    { archived: true },
    { sourceKey: "Google Calendar:abc" },
  ]) {
    assert.equal(
      eventPreview({ ...task, ...patch }),
      null,
      JSON.stringify(patch),
    );
  }
  const p = eventPreview({ ...task, minutes: undefined });
  assert.equal(p.minutes, 30);
  assert.equal(Date.parse(p.end) - Date.parse(p.start), 30 * 60000);
  assert.equal(Object.hasOwn(p, "notes"), false);
});
test("local calendar export rejects DST gaps and ambiguous hours and respects midnight", () => {
  const before = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    for (const [date, time] of [
      ["2027-03-14", "02:30"],
      ["2027-11-07", "01:30"],
    ]) {
      assert.equal(eventPreview({ ...task, date, time }), null);
    }
    const p = eventPreview({ ...task, time: "23:30" });
    assert.equal(p.start, "2027-01-09T04:30:00.000Z");
    assert.equal(p.end, "2027-01-09T05:15:00.000Z");
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});
test("calendar creation uses separate delegated scopes and sends only approved details once", async () => {
  assert.equal(calendarScope(google), "calendar.events.owned");
  assert.equal(calendarScope(ms), "Calendars.ReadWrite");
  const p = eventPreview(task);
  for (const s of [google, ms]) {
    const expected =
      s === google
        ? {
            summary: p.title,
            id: id.replaceAll("-", ""),
            start: { dateTime: p.start },
            end: { dateTime: p.end },
          }
        : {
            subject: p.title,
            transactionId: id,
            start: { dateTime: p.start.slice(0, -1), timeZone: "UTC" },
            end: { dateTime: p.end.slice(0, -1), timeZone: "UTC" },
          };
    const calls = [];
    const result = await publishEvent(
      s,
      p,
      id,
      token,
      signal(),
      async (url, opts) => {
        calls.push([url, opts]);
        return Response.json(
          { ...expected, id: expected.id || "outlook-id" },
          { status: 201 },
        );
      },
    );
    assert.equal(result, "created");
    assert.equal(calls.length, 1);
    const [url, opts] = calls[0];
    assert.equal(
      url,
      s === google
        ? "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=none"
        : "https://graph.microsoft.com/v1.0/me/events",
    );
    assert.equal(opts.method, "POST");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.headers.Authorization, "Bearer synthetic");
    assert.deepEqual(JSON.parse(opts.body), expected);
  }
});
test("denial, rate limit, timeout and uncertain outcomes are distinct and never auto-retried", async () => {
  for (const [status, expect] of [
    [400, "rejected"],
    [401, "rejected"],
    [403, "rejected"],
    [429, "rejected"],
    [409, "unknown"],
    [500, "unknown"],
    [201, "unknown"],
    [0, "unknown"],
  ]) {
    let n = 0;
    const result = await publishEvent(
      google,
      eventPreview(task),
      id,
      token,
      signal(),
      async () => {
        n++;
        if (!status) throw Error("network");
        return Response.json({ id: "wrong" }, { status });
      },
    );
    assert.equal(n, 1);
    assert.equal(result, expect);
  }
});
test("an invalid grant, reservation or cancelled request cannot initiate an event write", async () => {
  let n = 0;
  const controller = new AbortController();
  controller.abort();
  for (const args of [
    [ms, id, "", signal()],
    [google, "bad", token, signal()],
    ["Drive", id, token, signal()],
    [ms, id, token, controller.signal],
  ]) {
    const [s, k, t, a] = args;
    await assert.rejects(
      publishEvent(s, eventPreview(task), k, t, a, async () => {
        n++;
      }),
    );
  }
  assert.equal(n, 0);
});
