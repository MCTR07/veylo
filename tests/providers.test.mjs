import test from "node:test";
import assert from "node:assert/strict";
import { pull } from "../src/providers.ts";
const run = (service) =>
  pull(service, "test", new AbortController().signal, "2026-02-01");
test("Graph uses /me, bounds retries and checks every page origin", async (t) => {
  let urls = [];
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    urls.push(String(url));
    assert.equal(options.redirect, "error");
    if (urls.length === 1)
      return new Response(null, {
        status: 429,
        headers: { "retry-after": "0" },
      });
    return Response.json(
      urls.length === 2
        ? {
            value: [{ id: "a", subject: "Hello" }],
            "@odata.nextLink":
              "https://graph.microsoft.com/v1.0/me/messages?$skip=1",
          }
        : { value: [{ id: "b", subject: "Bye" }] },
    );
  });
  assert.deepEqual(
    (await run("Outlook Mail")).map((x) => x.title),
    ["Hello", "Bye"],
  );
  assert.match(urls[0], /v1.0\/me\/messages/);
  mock.mock.mockImplementation(async () =>
    Response.json({
      value: [],
      "@odata.nextLink": "https://untrusted.invalid/",
    }),
  );
  await assert.rejects(run("Outlook Mail"), /page/i);
  mock.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await assert.rejects(run("Planner"), /consent|authoriz/i);
});
test("Google pagination, time offsets and organizer preservation", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      String(url).includes("pageToken=")
        ? {
            items: [
              { id: "2", summary: "Later", start: { date: "2026-02-07" } },
            ],
          }
        : {
            nextPageToken: "more",
            items: [
              {
                id: "1",
                summary: "Sync",
                organizer: { displayName: "Test" },
                start: { dateTime: "2026-02-03T09:00:00+05:30" },
                end: { dateTime: "2026-02-03T10:00:00+05:30" },
              },
            ],
          },
    ),
  );
  const rows = await run("Google Calendar");
  assert.equal(mock.mock.callCount(), 2);
  assert.equal(rows[0].minutes, 60);
  assert.equal(rows[0].organizer, "Test");
  assert.equal(rows[1].date, "2026-02-07");
});
test("optional picker reads only chosen calendars, scopes duplicate IDs and keeps the primary key stable", async (t) => {
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    urls.push(url.href);
    if (url.pathname.endsWith("calendarList"))
      return Response.json({
        items: [
          { id: "default", primary: true, summary: "Work" },
          { id: "team@example.test", summary: "Team" },
          { id: "other", summary: "Other" },
        ],
      });
    assert.match(url.search, /showDeleted=true/);
    return Response.json({
      items: [{ id: "one", summary: "Busy", start: { date: "2026-02-02" } }],
    });
  });
  const rows = await pull(
    "Google Calendar",
    "mock",
    new AbortController().signal,
    "2026-02-01",
    async (choices) => {
      assert.equal(choices.length, 3);
      return choices.slice(0, 2).map((x) => x.id);
    },
  );
  assert.equal(urls.length, 3);
  assert.match(urls[2], /team%40example.test/);
  assert.deepEqual(
    rows.map((x) => x.calendar),
    ["Google Calendar · Work", "Google Calendar · Team"],
  );
  assert.equal(rows[0].sourceKey, "Google Calendar:one");
  assert.notEqual(rows[0].sourceKey, rows[1].sourceKey);
  await assert.rejects(
    pull(
      "Google Calendar",
      "mock",
      new AbortController().signal,
      "2026-02-01",
      async () => ["other-tenant"],
    ),
    /selection/i,
  );
});
test("Outlook optional calendar selection and Google Task lists reject unknown or unsafe paths", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async (url) => {
    if (url.pathname.endsWith("/calendars"))
      return Response.json({ value: [{ id: "team", name: "Team" }] });
    assert.match(url.pathname, /\/me\/calendars\/team\/calendarView$/);
    return Response.json({
      value: [{ id: "a", subject: "Standup", isCancelled: true }],
    });
  });
  const read = (name, id) =>
    pull(name, "mock", new AbortController().signal, "2026-02-01", async () => [
      id,
    ]);
  assert.equal((await read("Outlook Calendar", "team"))[0].cancelled, true);
  request.mock.mockImplementation(async (url) =>
    url.pathname.endsWith("/lists")
      ? Response.json({ items: [{ id: "my", title: "Studies" }] })
      : Response.json({ items: [{ id: "one", title: "Revise" }] }),
  );
  assert.equal((await read("Google Tasks", "my"))[0].title, "Revise");
  request.mock.mockImplementation(async () =>
    Response.json({ items: [{ id: "..", title: "Bad" }] }),
  );
  await assert.rejects(read("Google Tasks", ".."), /identifier/i);
});
test("calendar reads skip our own receipts while keeping unrelated events", async (t) => {
  const k = crypto.randomUUID(),
    ignore = new Set([k]);
  const req = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      items: [
        { id: k.replaceAll("-", ""), summary: "Already here" },
        { id: "new", summary: "External" },
      ],
    }),
  );
  const read = (s) =>
    pull(s, "fake", new AbortController().signal, "2027-01-08", undefined, {
      published: ignore,
      days: 7,
    });
  assert.deepEqual(
    (await read("Google Calendar")).map((r) => r.title),
    ["External"],
  );
  const range = req.mock.calls[0].arguments[0].searchParams;
  assert.equal(
    (Date.parse(range.get("timeMax")) - Date.parse(range.get("timeMin"))) /
      86400000,
    7,
  );
  req.mock.mockImplementation(async () =>
    Response.json({
      value: [
        { id: "external", subject: "External" },
        { id: "remote", transactionId: k, subject: "Local" },
      ],
    }),
  );
  assert.deepEqual(
    (await read("Outlook Calendar")).map((r) => r.title),
    ["External"],
  );
});
test("time-zone aware provider feeds refuse ambiguous clocks and bad response bodies", async (t) => {
  const req = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      value: [
        {
          id: "local",
          subject: "Local",
          start: {
            dateTime: "2026-03-02T09:00:00.0000000",
            timeZone: "India Standard Time",
          },
        },
      ],
    }),
  );
  await assert.rejects(run("Outlook Calendar"), /time zone/i);
  req.mock.mockImplementation(async () =>
    Response.json({
      items: [
        {
          id: "missing",
          start: { dateTime: "2026-03-02T09:00:00", timeZone: "Asia/Kolkata" },
        },
      ],
    }),
  );
  await assert.rejects(run("Google Calendar"), /time zone/i);
  req.mock.mockImplementation(async () =>
    Response.json({ items: [{ id: "bad", start: { dateTime: "invalidZ" } }] }),
  );
  await assert.rejects(run("Google Calendar"), /time zone/i);
});
test("a refresh stops on expired scopes or cancellation without scheduling retries", async (t) => {
  const abort = new AbortController();
  const req = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 403 }),
  );
  await assert.rejects(run("Google Drive"), /expired/);
  abort.abort();
  await assert.rejects(
    pull("Planner", "test", abort.signal, "2027-01-01"),
    /abort/i,
  );
  await assert.rejects(
    pull(
      "Google Calendar",
      "test",
      new AbortController().signal,
      "2027-01-01",
      undefined,
      { days: 365 },
    ),
    /range/,
  );
  assert.equal(req.mock.callCount(), 1);
});
